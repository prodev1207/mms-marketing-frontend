"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"
import {
  Upload,
  ImageIcon,
  Type,
  Send,
  Eye,
  Trash2,
  Edit3,
  AlertCircle,
  Clock,
  Users,
  Zap,
  Settings,
  CheckCircle,
  XCircle,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { apiClient } from "@/lib/api"

interface MmsMessage {
  text: string
  image: File | null
  imagePreview: string | null
  imageUrl?: string
}

interface SendResult {
  to: string
  name: string
  status: string
  messageId?: string
  error?: string
}

interface ScheduleOptions {
  sendNow: boolean
  scheduledTime?: string
  batchSize: number
  rateLimit: number // messages per minute
  priority: "low" | "normal" | "high"
}

interface QueueStatus {
  queueId: string
  totalMessages: number
  sentMessages: number
  failedMessages: number
  status: "queued" | "processing" | "completed" | "paused" | "failed"
  estimatedCompletion: string
  currentBatch: number
  totalBatches: number
}

interface TwilioAccount {
  id: string
  name: string
  accountSid: string
  status: "active" | "inactive" | "error"
  phoneNumbers: PhoneNumber[]
  dailyLimit: number
  dailySent: number
}

interface PhoneNumber {
  id: string
  phoneNumber: string
  friendlyName: string
  status: "active" | "inactive" | "pending"
  dailyLimit: number
  dailySent: number
}

interface CampaignSettings {
  selectedAccountId: string
  selectedPhoneNumbers: string[]
  loadBalancing: "round-robin" | "capacity-based" | "manual"
  accountDistribution: "auto" | "manual"
}

export function MmsComposer() {
  const [message, setMessage] = useState<MmsMessage>({
    text: "",
    image: null,
    imagePreview: null,
  })
  const [campaignName, setCampaignName] = useState("")
  const [selectedContacts, setSelectedContacts] = useState<any[]>([])
  const [isPreviewMode, setIsPreviewMode] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [sendProgress, setSendProgress] = useState(0)
  const [sendResults, setSendResults] = useState<SendResult[]>([])
  const [scheduleOptions, setScheduleOptions] = useState<ScheduleOptions>({
    sendNow: true,
    batchSize: 1000, // Default batch size for enterprise
    rateLimit: 100, // Messages per minute
    priority: "normal",
  })
  const [queueStatus, setQueueStatus] = useState<QueueStatus | null>(null)
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false)

  const [twilioAccounts, setTwilioAccounts] = useState<TwilioAccount[]>([])
  const [campaignSettings, setCampaignSettings] = useState<CampaignSettings>({
    selectedAccountId: "",
    selectedPhoneNumbers: [],
    loadBalancing: "capacity-based",
    accountDistribution: "auto",
  })
  const [loadingAccounts, setLoadingAccounts] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()

  const loadTwilioAccounts = async () => {
    setLoadingAccounts(true)
    try {
      const response = await fetch("/api/twilio-accounts")
      if (response.ok) {
        const data = await response.json()
        setTwilioAccounts(data.accounts || [])

        // Auto-select first active account if none selected
        if (!campaignSettings.selectedAccountId && data.accounts?.length > 0) {
          const activeAccount = data.accounts.find((acc: TwilioAccount) => acc.status === "active")
          if (activeAccount) {
            setCampaignSettings((prev) => ({
              ...prev,
              selectedAccountId: activeAccount.id,
              selectedPhoneNumbers: activeAccount.phoneNumbers
                .filter((phone: PhoneNumber) => phone.status === "active")
                .map((phone: PhoneNumber) => phone.id),
            }))
          }
        }
      }
    } catch (error) {
      console.error("Failed to load Twilio accounts:", error)
      toast({
        title: "Error",
        description: "Failed to load Twilio accounts",
        variant: "destructive",
      })
    } finally {
      setLoadingAccounts(false)
    }
  }

  const loadContacts = () => {
    const contacts = JSON.parse(localStorage.getItem("contacts") || "[]")
    setSelectedContacts(contacts)
  }

  const calculateSendingMetrics = () => {
    const totalContacts = selectedContacts.length
    const batchCount = Math.ceil(totalContacts / scheduleOptions.batchSize)

    const selectedAccount = twilioAccounts.find((acc) => acc.id === campaignSettings.selectedAccountId)
    const availablePhones =
      selectedAccount?.phoneNumbers.filter(
        (phone) => campaignSettings.selectedPhoneNumbers.includes(phone.id) && phone.status === "active",
      ) || []

    const totalDailyCapacity = availablePhones.reduce((sum, phone) => sum + (phone.dailyLimit - phone.dailySent), 0)
    const totalRateLimit = availablePhones.length * scheduleOptions.rateLimit

    const estimatedMinutes = totalRateLimit > 0 ? Math.ceil(totalContacts / totalRateLimit) : 0
    const estimatedHours = Math.floor(estimatedMinutes / 60)
    const remainingMinutes = estimatedMinutes % 60

    return {
      totalContacts,
      batchCount,
      estimatedTime: estimatedHours > 0 ? `${estimatedHours}h ${remainingMinutes}m` : `${estimatedMinutes}m`,
      costEstimate: (totalContacts * 0.0075).toFixed(2), // Approximate MMS cost
      availablePhones: availablePhones.length,
      totalDailyCapacity,
      canSendToday: totalContacts <= totalDailyCapacity,
    }
  }

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: "Please select an image smaller than 5MB.",
          variant: "destructive",
        })
        return
      }

      if (!file.type.startsWith("image/")) {
        toast({
          title: "Invalid file type",
          description: "Please select an image file.",
          variant: "destructive",
        })
        return
      }

      try {
        setIsUploadingImage(true)

        const response = await apiClient.uploadImage(file)

        if (response.success && response.data) {
          setMessage((prev) => ({
            ...prev,
            image: file,
            imagePreview: URL.createObjectURL(file),
            imageUrl: response.data.url,
          }))
          toast({
            title: "Image uploaded successfully",
            description: `File: ${response.data.filename}`,
          })
        } else {
          throw new Error(response.error || "Upload failed")
        }
      } catch (error) {
        console.error("Upload error:", error)
        toast({
          title: "Upload failed",
          description: error instanceof Error ? error.message : "Failed to upload image",
          variant: "destructive",
        })
      } finally {
        setIsUploadingImage(false)
      }
    }
  }

  const removeImage = () => {
    setMessage((prev) => ({
      ...prev,
      image: null,
      imagePreview: null,
      imageUrl: undefined,
    }))
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const handleTextChange = (text: string) => {
    if (text.length <= 1600) {
      setMessage((prev) => ({ ...prev, text }))
    }
  }

  const handleSend = async () => {
    if (!message.text.trim() || selectedContacts.length === 0) {
      toast({
        title: "Missing information",
        description: "Please add message text and select recipients",
        variant: "destructive",
      })
      return
    }

    try {
      setIsSending(true)
      setSendResults([])

      const campaignResponse = await apiClient.createCampaign({
        name: `Campaign ${new Date().toLocaleString()}`,
        message: message.text,
        image_url: message.imageUrl,
        status: "draft",
        recipients_count: selectedContacts.length,
      })

      if (!campaignResponse.success || !campaignResponse.data) {
        throw new Error(campaignResponse.error || "Failed to create campaign")
      }

      const recipientPhones = selectedContacts.map((r) => r.phone)
      const sendResponse = await apiClient.sendMms(campaignResponse.data.id!, recipientPhones)

      if (sendResponse.success && sendResponse.data) {
        toast({
          title: "Campaign started",
          description: `Sending to ${selectedContacts.length} recipients`,
        })

        const jobId = sendResponse.data.job_id
        const pollStatus = async () => {
          const statusResponse = await apiClient.getMmsStatus(jobId)
          if (statusResponse.success && statusResponse.data) {
            const { status, progress, results } = statusResponse.data
            setSendProgress(progress)

            if (results && results.length > 0) {
              setSendResults(
                results.map((result: any) => ({
                  to: result.to,
                  name: selectedContacts.find((r) => r.phone === result.to)?.name || "Unknown",
                  status: result.status,
                  messageId: result.message_id,
                  error: result.error,
                })),
              )
            }

            if (status === "completed" || status === "failed") {
              setIsSending(false)
              toast({
                title: status === "completed" ? "Campaign completed" : "Campaign failed",
                description: `Final status: ${status}`,
                variant: status === "completed" ? "default" : "destructive",
              })
            } else {
              setTimeout(pollStatus, 2000) // Poll every 2 seconds
            }
          }
        }

        setTimeout(pollStatus, 1000) // Start polling after 1 second
      } else {
        throw new Error(sendResponse.error || "Failed to send campaign")
      }
    } catch (error) {
      console.error("Send error:", error)
      toast({
        title: "Send failed",
        description: error instanceof Error ? error.message : "Failed to send messages",
        variant: "destructive",
      })
      setIsSending(false)
    }
  }

  useEffect(() => {
    loadContacts()
    loadTwilioAccounts()
  }, [])

  const characterCount = message.text.length
  const characterLimit = 1600
  const metrics = calculateSendingMetrics()
  const selectedAccount = twilioAccounts.find((acc) => acc.id === campaignSettings.selectedAccountId)

  return (
    <div className="space-y-4 md:space-y-6">
      <div>
        <h2 className="text-2xl md:text-3xl font-bold text-foreground">Enterprise MMS Composer</h2>
        <p className="text-sm md:text-base text-muted-foreground">
          Create and send large-scale multimedia campaigns with multi-account management
        </p>
      </div>

      {selectedContacts.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 md:gap-4">
          <Card>
            <CardContent className="p-3 md:p-4">
              <div className="flex flex-col md:flex-row md:items-center space-y-1 md:space-y-0 md:space-x-2">
                <Users className="h-4 w-4 text-chart-1 self-start" />
                <div className="min-w-0">
                  <div className="text-lg md:text-2xl font-bold truncate">{metrics.totalContacts.toLocaleString()}</div>
                  <div className="text-xs text-muted-foreground">Recipients</div>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 md:p-4">
              <div className="flex flex-col md:flex-row md:items-center space-y-1 md:space-y-0 md:space-x-2">
                <Zap className="h-4 w-4 text-chart-2 self-start" />
                <div className="min-w-0">
                  <div className="text-lg md:text-2xl font-bold">{metrics.availablePhones}</div>
                  <div className="text-xs text-muted-foreground">Phone Lines</div>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 md:p-4">
              <div className="flex flex-col md:flex-row md:items-center space-y-1 md:space-y-0 md:space-x-2">
                <Clock className="h-4 w-4 text-chart-3 self-start" />
                <div className="min-w-0">
                  <div className="text-lg md:text-2xl font-bold">{metrics.estimatedTime}</div>
                  <div className="text-xs text-muted-foreground">Est. Duration</div>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 md:p-4">
              <div className="flex flex-col md:flex-row md:items-center space-y-1 md:space-y-0 md:space-x-2">
                <span className="text-lg">💰</span>
                <div className="min-w-0">
                  <div className="text-lg md:text-2xl font-bold">${metrics.costEstimate}</div>
                  <div className="text-xs text-muted-foreground">Est. Cost</div>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 md:p-4">
              <div className="flex flex-col md:flex-row md:items-center space-y-1 md:space-y-0 md:space-x-2">
                {metrics.canSendToday ? (
                  <CheckCircle className="h-4 w-4 text-green-500 self-start" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-500 self-start" />
                )}
                <div className="min-w-0">
                  <div className="text-lg md:text-2xl font-bold">{metrics.totalDailyCapacity.toLocaleString()}</div>
                  <div className="text-xs text-muted-foreground">Daily Capacity</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card className="border-blue-200 bg-blue-50">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg md:text-xl flex items-center space-x-2">
            <Settings className="h-5 w-5" />
            <span>Twilio Account Configuration</span>
          </CardTitle>
          <CardDescription className="text-sm">
            Select Twilio accounts and phone numbers for this campaign
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Twilio Account</Label>
              <Select
                value={campaignSettings.selectedAccountId}
                onValueChange={(value) => {
                  const account = twilioAccounts.find((acc) => acc.id === value)
                  setCampaignSettings((prev) => ({
                    ...prev,
                    selectedAccountId: value,
                    selectedPhoneNumbers:
                      account?.phoneNumbers.filter((phone) => phone.status === "active").map((phone) => phone.id) || [],
                  }))
                }}
                disabled={loadingAccounts}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select Twilio account" />
                </SelectTrigger>
                <SelectContent>
                  {twilioAccounts.map((account) => (
                    <SelectItem key={account.id} value={account.id}>
                      <div className="flex items-center space-x-2">
                        <span>{account.name}</span>
                        <Badge variant={account.status === "active" ? "default" : "destructive"}>
                          {account.status}
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Load Balancing</Label>
              <Select
                value={campaignSettings.loadBalancing}
                onValueChange={(value: "round-robin" | "capacity-based" | "manual") =>
                  setCampaignSettings((prev) => ({ ...prev, loadBalancing: value }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="capacity-based">Capacity Based (Recommended)</SelectItem>
                  <SelectItem value="round-robin">Round Robin</SelectItem>
                  <SelectItem value="manual">Manual Selection</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {selectedAccount && (
            <div className="space-y-3">
              <Label>Phone Numbers ({selectedAccount.phoneNumbers.length} available)</Label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-32 overflow-y-auto">
                {selectedAccount.phoneNumbers.map((phone) => (
                  <div key={phone.id} className="flex items-center space-x-2 p-2 border rounded">
                    <input
                      type="checkbox"
                      id={phone.id}
                      checked={campaignSettings.selectedPhoneNumbers.includes(phone.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setCampaignSettings((prev) => ({
                            ...prev,
                            selectedPhoneNumbers: [...prev.selectedPhoneNumbers, phone.id],
                          }))
                        } else {
                          setCampaignSettings((prev) => ({
                            ...prev,
                            selectedPhoneNumbers: prev.selectedPhoneNumbers.filter((id) => id !== phone.id),
                          }))
                        }
                      }}
                      disabled={phone.status !== "active"}
                    />
                    <Label htmlFor={phone.id} className="flex-1 cursor-pointer">
                      <div className="flex items-center justify-between">
                        <span className="text-sm">{phone.phoneNumber}</span>
                        <div className="flex items-center space-x-1">
                          <Badge variant={phone.status === "active" ? "default" : "secondary"}>{phone.status}</Badge>
                          <span className="text-xs text-muted-foreground">
                            {phone.dailySent}/{phone.dailyLimit}
                          </span>
                        </div>
                      </div>
                    </Label>
                  </div>
                ))}
              </div>

              {campaignSettings.selectedPhoneNumbers.length > 0 && (
                <div className="text-sm text-muted-foreground">
                  {campaignSettings.selectedPhoneNumbers.length} phone number(s) selected for this campaign
                </div>
              )}
            </div>
          )}

          {twilioAccounts.length === 0 && !loadingAccounts && (
            <div className="text-center py-4">
              <p className="text-muted-foreground mb-2">No Twilio accounts configured</p>
              <Button variant="outline" onClick={() => (window.location.href = "/dashboard/accounts")}>
                Configure Accounts
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-yellow-200 bg-yellow-50">
        <CardContent className="pt-4 md:pt-6">
          <div className="flex flex-col sm:flex-row sm:items-start space-y-2 sm:space-y-0 sm:space-x-3">
            <AlertCircle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <div className="min-w-0">
              <h3 className="font-medium text-yellow-800">Multi-Account Enterprise Configuration</h3>
              <p className="text-sm text-yellow-700 mt-1">
                Configure multiple Twilio accounts with 5 10DLCs each for 40K+ daily volume. The system automatically
                distributes campaigns across accounts and phone numbers for optimal delivery rates and compliance.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 md:gap-6">
        <div className="space-y-4 md:space-y-6">
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg md:text-xl">Campaign Details</CardTitle>
              <CardDescription className="text-sm">Set up your enterprise MMS campaign</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="campaign-name">Campaign Name</Label>
                <Input
                  id="campaign-name"
                  placeholder="Enter campaign name"
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Recipients</Label>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 bg-muted rounded-lg space-y-2 sm:space-y-0">
                  <span className="text-sm">
                    {selectedContacts.length > 0
                      ? `${selectedContacts.length.toLocaleString()} contacts selected`
                      : "No contacts loaded"}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={loadContacts}
                    className="self-end sm:self-auto bg-transparent"
                  >
                    Load Contacts
                  </Button>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-2 sm:space-y-0">
                  <Label>Delivery Options</Label>
                  <Button variant="ghost" size="sm" onClick={() => setShowAdvancedOptions(!showAdvancedOptions)}>
                    <Settings className="h-4 w-4 mr-2" />
                    Advanced
                  </Button>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <input
                      type="radio"
                      id="send-now"
                      checked={scheduleOptions.sendNow}
                      onChange={() => setScheduleOptions((prev) => ({ ...prev, sendNow: true }))}
                    />
                    <Label htmlFor="send-now">Send immediately</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="radio"
                      id="schedule"
                      checked={!scheduleOptions.sendNow}
                      onChange={() => setScheduleOptions((prev) => ({ ...prev, sendNow: false }))}
                    />
                    <Label htmlFor="schedule">Schedule for later</Label>
                  </div>

                  {!scheduleOptions.sendNow && (
                    <Input
                      type="datetime-local"
                      value={scheduleOptions.scheduledTime || ""}
                      onChange={(e) => setScheduleOptions((prev) => ({ ...prev, scheduledTime: e.target.value }))}
                      min={new Date().toISOString().slice(0, 16)}
                    />
                  )}
                </div>

                {showAdvancedOptions && (
                  <div className="space-y-3 p-3 md:p-4 bg-muted rounded-lg">
                    <div className="space-y-2">
                      <Label>Batch Size</Label>
                      <Select
                        value={scheduleOptions.batchSize.toString()}
                        onValueChange={(value) =>
                          setScheduleOptions((prev) => ({ ...prev, batchSize: Number.parseInt(value) }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="500">500 (Conservative)</SelectItem>
                          <SelectItem value="1000">1,000 (Recommended)</SelectItem>
                          <SelectItem value="2500">2,500 (Aggressive)</SelectItem>
                          <SelectItem value="5000">5,000 (Maximum)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>Rate Limit (per minute)</Label>
                      <Select
                        value={scheduleOptions.rateLimit.toString()}
                        onValueChange={(value) =>
                          setScheduleOptions((prev) => ({ ...prev, rateLimit: Number.parseInt(value) }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="50">50 (Safe)</SelectItem>
                          <SelectItem value="100">100 (Recommended)</SelectItem>
                          <SelectItem value="200">200 (Fast)</SelectItem>
                          <SelectItem value="300">300 (Maximum)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>Priority</Label>
                      <Select
                        value={scheduleOptions.priority}
                        onValueChange={(value: "low" | "normal" | "high") =>
                          setScheduleOptions((prev) => ({ ...prev, priority: value }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="normal">Normal</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center space-x-2 text-lg md:text-xl">
                <ImageIcon className="h-5 w-5" />
                <span>Image</span>
              </CardTitle>
              <CardDescription className="text-sm">Add an image to your MMS (optional)</CardDescription>
            </CardHeader>
            <CardContent>
              {!message.imagePreview ? (
                <div
                  className="border-2 border-dashed border-border rounded-lg p-4 md:p-6 text-center hover:border-accent transition-colors cursor-pointer"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-6 w-6 md:h-8 md:w-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm font-medium text-foreground mb-1">Upload Image</p>
                  <p className="text-xs text-muted-foreground">PNG, JPG up to 5MB</p>
                  <Input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="relative">
                    <img
                      src={message.imagePreview || "/placeholder.svg"}
                      alt="MMS preview"
                      className="w-full h-32 md:h-48 object-cover rounded-lg"
                    />
                    <Button variant="destructive" size="sm" className="absolute top-2 right-2" onClick={removeImage}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    {isUploadingImage && (
                      <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center rounded-lg">
                        <div className="text-white text-sm">Uploading...</div>
                      </div>
                    )}
                  </div>
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploadingImage}
                      className="flex-1 sm:flex-none"
                    >
                      <Edit3 className="h-4 w-4 mr-2" />
                      Replace
                    </Button>
                    <Input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center space-x-2 text-lg md:text-xl">
                <Type className="h-5 w-5" />
                <span>Message Text</span>
              </CardTitle>
              <CardDescription className="text-sm">Write your message content</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Textarea
                  placeholder="Enter your message text..."
                  value={message.text}
                  onChange={(e) => handleTextChange(e.target.value)}
                  className="min-h-24 md:min-h-32 resize-none"
                />
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">
                    {characterCount}/{characterLimit} characters
                  </span>
                  <Badge variant={characterCount > characterLimit * 0.9 ? "destructive" : "secondary"}>
                    {characterCount > 160 ? "MMS" : "SMS"}
                  </Badge>
                </div>
              </div>

              <Separator />

              {(isSending || queueStatus) && (
                <div className="space-y-3">
                  {queueStatus && (
                    <div className="p-3 md:p-4 bg-muted rounded-lg">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-2 space-y-1 sm:space-y-0">
                        <span className="text-sm font-medium">Queue Status</span>
                        <Badge
                          variant={
                            queueStatus.status === "completed"
                              ? "default"
                              : queueStatus.status === "processing"
                                ? "secondary"
                                : queueStatus.status === "failed"
                                  ? "destructive"
                                  : "outline"
                          }
                        >
                          {queueStatus.status}
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground space-y-1">
                        <div>
                          Batch {queueStatus.currentBatch} of {queueStatus.totalBatches}
                        </div>
                        <div>
                          Sent: {queueStatus.sentMessages.toLocaleString()} /{" "}
                          {queueStatus.totalMessages.toLocaleString()}
                        </div>
                        {queueStatus.status === "processing" && (
                          <div>Est. completion: {new Date(queueStatus.estimatedCompletion).toLocaleTimeString()}</div>
                        )}
                      </div>
                    </div>
                  )}

                  {isSending && (
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>Processing campaign...</span>
                        <span>{sendProgress}%</span>
                      </div>
                      <Progress value={sendProgress} />
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2 sm:space-x-2">
                <Button
                  variant="outline"
                  onClick={() => setIsPreviewMode(!isPreviewMode)}
                  className="w-full sm:flex-1"
                  disabled={isSending}
                >
                  <Eye className="h-4 w-4 mr-2" />
                  {isPreviewMode ? "Edit" : "Preview"}
                </Button>
                <Button
                  onClick={handleSend}
                  disabled={
                    isSending ||
                    isUploadingImage ||
                    (!message.text.trim() && !message.image) ||
                    (!scheduleOptions.sendNow && !scheduleOptions.scheduledTime)
                  }
                  className="w-full sm:flex-1"
                >
                  <Send className="h-4 w-4 mr-2" />
                  {isSending ? "Processing..." : scheduleOptions.sendNow ? "Launch Campaign" : "Schedule Campaign"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 md:space-y-6">
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg md:text-xl">Message Preview</CardTitle>
              <CardDescription className="text-sm">How your MMS will appear to recipients</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-3 md:p-4 rounded-lg border">
                <div className="bg-white rounded-lg p-3 md:p-4 shadow-sm max-w-sm mx-auto">
                  <div className="flex items-center space-x-2 mb-3">
                    <div className="w-6 h-6 md:w-8 md:h-8 bg-accent rounded-full flex items-center justify-center">
                      <span className="text-xs font-bold text-white">You</span>
                    </div>
                    <span className="text-sm font-medium">Your Business</span>
                  </div>

                  {message.imagePreview && (
                    <div className="mb-3">
                      <img
                        src={message.imagePreview || "/placeholder.svg"}
                        alt="MMS preview"
                        className="w-full rounded-lg"
                      />
                    </div>
                  )}

                  {message.text && (
                    <div className="bg-accent text-white p-2 md:p-3 rounded-lg rounded-bl-none">
                      <p className="text-sm whitespace-pre-wrap">{message.text}</p>
                    </div>
                  )}

                  {!message.text && !message.imagePreview && (
                    <div className="text-center py-6 md:py-8 text-muted-foreground">
                      <ImageIcon className="h-6 w-6 md:h-8 md:w-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">Your message preview will appear here</p>
                    </div>
                  )}

                  <div className="text-xs text-muted-foreground mt-2 text-right">
                    {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {selectedContacts.length > 0 && (
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-lg md:text-xl">
                  Recipients ({selectedContacts.length.toLocaleString()})
                </CardTitle>
                <CardDescription className="text-sm">Contacts who will receive this message</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-48 md:max-h-64 overflow-y-auto">
                  {selectedContacts.slice(0, 10).map((contact, index) => (
                    <div key={index} className="flex items-center space-x-3 p-2 bg-muted rounded-lg">
                      <div className="w-6 h-6 md:w-8 md:h-8 bg-accent rounded-full flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-bold text-white">
                          {contact.name?.charAt(0)?.toUpperCase() || "?"}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{contact.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{contact.phone}</p>
                      </div>
                    </div>
                  ))}
                  {selectedContacts.length > 10 && (
                    <p className="text-xs text-muted-foreground text-center py-2">
                      +{(selectedContacts.length - 10).toLocaleString()} more contacts
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {sendResults.length > 0 && (
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-lg md:text-xl">Send Results</CardTitle>
                <CardDescription className="text-sm">Status of message delivery</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-48 md:max-h-64 overflow-y-auto">
                  {sendResults.map((result, index) => (
                    <div
                      key={index}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-2 bg-muted rounded-lg space-y-1 sm:space-y-0"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{result.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{result.to}</p>
                      </div>
                      <Badge
                        variant={result.status === "sent" ? "default" : "destructive"}
                        className="self-start sm:self-auto"
                      >
                        {result.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
