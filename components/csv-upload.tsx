"use client"

import type React from "react"

import { useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"
import { Upload, FileText, CheckCircle, AlertCircle, X, Database, Clock, Users } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { apiClient } from "@/lib/api"

interface Contact {
  //name: string
  phone: string
  //email?: string
  status: "valid" | "invalid" | "duplicate"
  error?: string
}

interface BatchInfo {
  batchId: string
  size: number
  status: "pending" | "processing" | "completed" | "failed"
  progress: number
}

export function CsvUpload() {
  const [file, setFile] = useState<File | null>(null)
  const [contacts, setContacts] = useState<Contact[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [validationComplete, setValidationComplete] = useState(false)
  const [batches, setBatches] = useState<BatchInfo[]>([])
  const [totalContacts, setTotalContacts] = useState(0)
  const [estimatedTime, setEstimatedTime] = useState(0)
  const [backgroundProcessingStarted, setBackgroundProcessingStarted] = useState(false)
  const { toast } = useToast()

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0]
    if (selectedFile && selectedFile.type === "text/csv") {
      setFile(selectedFile)
      setContacts([])
      setValidationComplete(false)
      setUploadProgress(0)
      setBatches([])
      setTotalContacts(0)
      setEstimatedTime(0)
    } else {
      toast({
        title: "Invalid file type",
        description: "Please select a CSV file.",
        variant: "destructive",
      })
    }
  }

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()
      const droppedFile = event.dataTransfer.files[0]
      if (droppedFile && droppedFile.type === "text/csv") {
        setFile(droppedFile)
        setContacts([])
        setValidationComplete(false)
        setUploadProgress(0)
        setBatches([])
        setTotalContacts(0)
        setEstimatedTime(0)
      } else {
        toast({
          title: "Invalid file type",
          description: "Please drop a CSV file.",
          variant: "destructive",
        })
      }
    },
    [toast],
  )

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault()
  }

  const validatePhoneNumber = (phone: string): boolean => {
    const phoneRegex = /^(\+1|1)?[\s\-.]?($$[0-9]{3}$$|[0-9]{3})[\s\-.]?[0-9]{3}[\s\-.]?[0-9]{4}$|^\+[1-9]\d{1,14}$/
    return phoneRegex.test(phone.replace(/[\s\-$$$$.]/g, ""))
  }

  const processCSV = async () => {
    if (!file) return

    setIsProcessing(true)
    setUploadProgress(0)

    try {
      const text = await file.text()
      const lines = text.split("\n").filter((line) => line.trim())
      const headers = lines[0].split(",").map((h) => h.trim().toLowerCase())

      const nameIndex = headers.findIndex((h) => h.includes("name"))
      const phoneIndex = headers.findIndex((h) => h.includes("phone") || h.includes("mobile"))
      const emailIndex = headers.findIndex((h) => h.includes("email"))

      if (nameIndex === -1 || phoneIndex === -1) {
        throw new Error("CSV must contain 'name' and 'phone' columns")
      }

      const totalRows = lines.length - 1
      setTotalContacts(totalRows)

      const estimatedMinutes = Math.ceil(totalRows / 10000)
      setEstimatedTime(estimatedMinutes)

      const processedContacts: Contact[] = []
      const phoneNumbers = new Set<string>()

      const CHUNK_SIZE = 1000
      const chunks = Math.ceil(totalRows / CHUNK_SIZE)

      for (let chunkIndex = 0; chunkIndex < chunks; chunkIndex++) {
        const startIndex = chunkIndex * CHUNK_SIZE + 1
        const endIndex = Math.min(startIndex + CHUNK_SIZE, lines.length)

        for (let i = startIndex; i < endIndex; i++) {
          const row = lines[i].split(",").map((cell) => cell.trim().replace(/"/g, ""))

          if (row.length < Math.max(nameIndex, phoneIndex) + 1) continue

          const name = row[nameIndex]
          const phone = row[phoneIndex]
          const email = emailIndex !== -1 ? row[emailIndex] : undefined

          let status: "valid" | "invalid" | "duplicate" = "valid"
          let error: string | undefined

          if (!name || !phone) {
            status = "invalid"
            error = "Missing required fields"
          } else if (!validatePhoneNumber(phone)) {
            status = "invalid"
            error = "Invalid phone number format"
          } else if (phoneNumbers.has(phone)) {
            status = "duplicate"
            error = "Duplicate phone number"
          } else {
            phoneNumbers.add(phone)
          }

          processedContacts.push({
            //name,
            phone,
            //email,
            status,
            error,
          })
        }

        setUploadProgress(Math.round(((chunkIndex + 1) / chunks) * 100))

        await new Promise((resolve) => setTimeout(resolve, 10))
      }

      setContacts(processedContacts)
      setValidationComplete(true)

      const validCount = processedContacts.filter((c) => c.status === "valid").length
      const invalidCount = processedContacts.filter((c) => c.status === "invalid").length
      const duplicateCount = processedContacts.filter((c) => c.status === "duplicate").length

      toast({
        title: "CSV processed successfully",
        description: `${validCount.toLocaleString()} valid, ${invalidCount.toLocaleString()} invalid, ${duplicateCount.toLocaleString()} duplicates`,
      })
    } catch (error) {
      toast({
        title: "Processing failed",
        description: error instanceof Error ? error.message : "Failed to process CSV file",
        variant: "destructive",
      })
    } finally {
      setIsProcessing(false)
    }
  }

  const saveContacts = async () => {
    const validContacts = contacts.filter((c) => c.status === "valid")

    if (validContacts.length === 0) {
      toast({
        title: "No valid contacts",
        description: "Please fix validation errors before saving.",
        variant: "destructive",
      })
      return
    }

    setBackgroundProcessingStarted(true)

    const BATCH_SIZE = 5000
    const totalBatches = Math.ceil(validContacts.length / BATCH_SIZE)
    const batchInfos: BatchInfo[] = []

    for (let i = 0; i < totalBatches; i++) {
      batchInfos.push({
        batchId: `batch_${Date.now()}_${i}`,
        size: Math.min(BATCH_SIZE, validContacts.length - i * BATCH_SIZE),
        status: "pending",
        progress: 0,
      })
    }
    setBatches(batchInfos)

    toast({
      title: "Background processing started",
      description: `Processing ${validContacts.length.toLocaleString()} contacts in ${totalBatches} batches. You can continue using the app.`,
    })

    processContactsInBackground(validContacts, totalBatches, BATCH_SIZE)

    setFile(null)
    setContacts([])
    setValidationComplete(false)
    setUploadProgress(0)
    setTotalContacts(0)
  }

  const processContactsInBackground = async (validContacts: Contact[], totalBatches: number, BATCH_SIZE: number) => {    

    for (let i = 0; i < totalBatches; i++) {
      const startIndex = i * BATCH_SIZE
      const endIndex = Math.min(startIndex + BATCH_SIZE, validContacts.length)
      const batchContacts = validContacts.slice(startIndex, endIndex)

      setBatches((prev) => prev.map((batch, index) => (index === i ? { ...batch, status: "processing" } : batch)))

      try {
        await new Promise((resolve) => setTimeout(resolve, 1000))

        const response = await apiClient.bulkCreateContacts(batchContacts)

        if (response.success) {
          setBatches((prev) =>
            prev.map((batch, index) => (index === i ? { ...batch, status: "completed", progress: 100 } : batch)),
          )

          toast({
            title: `Batch ${i + 1} completed`,
            description: `${batchContacts.length.toLocaleString()} contacts saved successfully.`,
          })
        } else {
          throw new Error(response.error || "Failed to save batch")
        }
      } catch (error) {
        console.log("[v0] Batch", i + 1, "failed:", error)
        setBatches((prev) => prev.map((batch, index) => (index === i ? { ...batch, status: "failed" } : batch)))

        toast({
          title: `Batch ${i + 1} failed`,
          description:
            error instanceof Error ? error.message : "Failed to save batch. Check background processing status.",
          variant: "destructive",
        })
      }

      if (i < totalBatches - 1) {
        await new Promise((resolve) => setTimeout(resolve, 500))
      }
    }

    console.log("[v0] Background processing completed")
    toast({
      title: "All batches completed",
      description: `${validContacts.length.toLocaleString()} contacts processed in ${totalBatches} batches.`,
    })

    setTimeout(() => {
      setBackgroundProcessingStarted(false)
      setBatches([])
    }, 5000)
  }

  const validCount = contacts.filter((c) => c.status === "valid").length
  const invalidCount = contacts.filter((c) => c.status === "invalid").length
  const duplicateCount = contacts.filter((c) => c.status === "duplicate").length

  return (
    <div className="space-y-4 md:space-y-6">
      <div>
        <h2 className="text-2xl md:text-3xl font-bold text-foreground">Enterprise Lead Upload</h2>
        <p className="text-sm md:text-base text-muted-foreground">
          Import massive contact lists with batch processing (40K+ daily capacity)
        </p>
        {backgroundProcessingStarted && (
          <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-800">
              Background processing active - you can continue using the app while campaign is being worked.
            </p>
          </div>
        )}
      </div>

      {totalContacts > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-4">
          <Card>
            <CardContent className="p-3 md:p-4">
              <div className="flex flex-col md:flex-row md:items-center space-y-1 md:space-y-0 md:space-x-2">
                <Users className="h-4 w-4 text-chart-1 self-start" />
                <div className="min-w-0">
                  <div className="text-lg md:text-2xl font-bold truncate">{totalContacts.toLocaleString()}</div>
                  <div className="text-xs text-muted-foreground">Total Contacts</div>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 md:p-4">
              <div className="flex flex-col md:flex-row md:items-center space-y-1 md:space-y-0 md:space-x-2">
                <Database className="h-4 w-4 text-chart-2 self-start" />
                <div className="min-w-0">
                  <div className="text-lg md:text-2xl font-bold">{Math.ceil(totalContacts / 5000)}</div>
                  <div className="text-xs text-muted-foreground">Processing Batches</div>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 md:p-4">
              <div className="flex flex-col md:flex-row md:items-center space-y-1 md:space-y-0 md:space-x-2">
                <Clock className="h-4 w-4 text-chart-3 self-start" />
                <div className="min-w-0">
                  <div className="text-lg md:text-2xl font-bold">{estimatedTime}m</div>
                  <div className="text-xs text-muted-foreground">Est. Processing Time</div>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 md:p-4">
              <div className="flex flex-col md:flex-row md:items-center space-y-1 md:space-y-0 md:space-x-2">
                <CheckCircle className="h-4 w-4 text-chart-4 self-start" />
                <div className="min-w-0">
                  <div className="text-lg md:text-2xl font-bold">{Math.round((validCount / totalContacts) * 100)}%</div>
                  <div className="text-xs text-muted-foreground">Validation Rate</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg md:text-xl">Enterprise CSV Upload</CardTitle>
          <CardDescription className="text-sm">
            Upload CSV files with up to 100K+ contacts. Supports batch processing and validation. Required columns:
            name, phone, email (optional)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!file ? (
            <div
              className="border-2 border-dashed border-border rounded-lg p-6 md:p-8 text-center hover:border-accent transition-colors cursor-pointer"
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onClick={() => document.getElementById("file-input")?.click()}
            >
              <Upload className="h-8 w-8 md:h-12 md:w-12 text-muted-foreground mx-auto mb-3 md:mb-4" />
              <p className="text-base md:text-lg font-medium text-foreground mb-2">Drop your CSV file here</p>
              <p className="text-sm text-muted-foreground mb-3 md:mb-4">Supports files up to 100MB (100K+ contacts)</p>
              <Button variant="outline" size="sm" className="w-full sm:w-auto bg-transparent">
                <FileText className="h-4 w-4 mr-2" />
                Select CSV File
              </Button>
              <Input id="file-input" type="file" accept=".csv" onChange={handleFileSelect} className="hidden" />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 md:p-4 bg-card rounded-lg border space-y-2 sm:space-y-0">
                <div className="flex items-center space-x-3 min-w-0 flex-1">
                  <FileText className="h-6 w-6 md:h-8 md:w-8 text-accent flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground truncate">{file.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {(file.size / (1024 * 1024)).toFixed(1)} MB
                      {totalContacts > 0 && ` • ${totalContacts.toLocaleString()} contacts`}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setFile(null)
                    setContacts([])
                    setValidationComplete(false)
                    setBatches([])
                    setTotalContacts(0)
                  }}
                  className="self-end sm:self-center"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {isProcessing && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Processing CSV in chunks...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <Progress value={uploadProgress} />
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2 sm:space-x-2">
                <Button onClick={processCSV} disabled={isProcessing} className="w-full sm:w-auto">
                  {isProcessing ? "Processing..." : "Validate CSV"}
                </Button>
                {validationComplete && validCount > 0 && (
                  <Button onClick={saveContacts} variant="default" className="w-full sm:w-auto">
                    Start Background Save ({validCount.toLocaleString()} Valid Contacts)
                  </Button>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {(batches.length > 0 || backgroundProcessingStarted) && (
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg md:text-xl">Background Processing Status</CardTitle>
            <CardDescription className="text-sm">
              {backgroundProcessingStarted
                ? "Contacts are being processed in the background - you can continue using the app"
                : "Background processing completed"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 md:space-y-3">
              {batches.map((batch, index) => (
                <div
                  key={batch.batchId}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 bg-muted rounded-lg space-y-2 sm:space-y-0"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center space-y-1 sm:space-y-0 sm:space-x-3">
                    <div className="text-sm font-medium">Batch {index + 1}</div>
                    <Badge
                      variant={
                        batch.status === "completed"
                          ? "default"
                          : batch.status === "processing"
                            ? "secondary"
                            : batch.status === "failed"
                              ? "destructive"
                              : "outline"
                      }
                      className="self-start sm:self-auto"
                    >
                      {batch.status}
                    </Badge>
                    <div className="text-sm text-muted-foreground">{batch.size.toLocaleString()} contacts</div>
                  </div>
                  <div className="flex items-center space-x-2 self-end sm:self-auto">
                    {batch.status === "processing" && (
                      <div className="w-16 sm:w-16">
                        <Progress value={batch.progress} className="h-2" />
                      </div>
                    )}
                    {batch.status === "completed" && <CheckCircle className="h-4 w-4 text-green-600" />}
                    {batch.status === "failed" && <AlertCircle className="h-4 w-4 text-red-600" />}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {validationComplete && (
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg md:text-xl">Validation Results</CardTitle>
            <CardDescription className="text-sm">Review your contact list before batch processing</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2 mb-4 md:mb-6">
              <Badge variant="default" className="bg-chart-4 text-white">
                <CheckCircle className="h-3 w-3 mr-1" />
                {validCount.toLocaleString()} Valid
              </Badge>
              <Badge variant="destructive">
                <AlertCircle className="h-3 w-3 mr-1" />
                {invalidCount.toLocaleString()} Invalid
              </Badge>
              <Badge variant="secondary">
                <AlertCircle className="h-3 w-3 mr-1" />
                {duplicateCount.toLocaleString()} Duplicates
              </Badge>
            </div>

            <div className="max-h-80 md:max-h-96 overflow-y-auto">
              <div className="space-y-2">
                {contacts.slice(0, 100).map((contact, index) => (
                  <div
                    key={index}
                    className={`flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 rounded-lg border space-y-2 sm:space-y-0 ${
                      contact.status === "valid"
                        ? "bg-green-50 border-green-200"
                        : contact.status === "duplicate"
                          ? "bg-yellow-50 border-yellow-200"
                          : "bg-red-50 border-red-200"
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{contact.name}</p>
                      <p className="text-sm text-muted-foreground truncate">{contact.phone}</p>
                      {contact.email && <p className="text-sm text-muted-foreground truncate">{contact.email}</p>}
                    </div>
                    <div className="flex items-center space-x-2 self-end sm:self-auto">
                      {contact.status === "valid" && <CheckCircle className="h-4 w-4 text-green-600" />}
                      {contact.status !== "valid" && (
                        <div className="text-right">
                          <AlertCircle className="h-4 w-4 text-red-600 mb-1" />
                          <p className="text-xs text-red-600">{contact.error}</p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {contacts.length > 100 && (
                  <p className="text-sm text-muted-foreground text-center py-2">
                    Showing first 100 contacts. {(contacts.length - 100).toLocaleString()} more contacts in file.
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
