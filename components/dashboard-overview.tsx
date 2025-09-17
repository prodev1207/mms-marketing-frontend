"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Settings, Phone, Clock, MessageSquare, Image, Save, X, CheckCircle, AlertCircle } from "lucide-react"
import { apiClient } from "@/lib/api"

interface MessageState {
  type: 'error' | 'success' | null
  message: string
}

export function DashboardOverview() {
  // State for custom messages
  const [messageState, setMessageState] = useState<MessageState>({ type: null, message: "" })
  
  // State for all form inputs
  const [twilioSid, setTwilioSid] = useState("")
  const [twilioToken, setTwilioToken] = useState("")
  const [phoneNumbers, setPhoneNumbers] = useState<string[]>([""])
  const [durationHours, setDurationHours] = useState(1)
  const [messageBody, setMessageBody] = useState("")
  const [isMMS, setIsMMS] = useState(false)
  const [imageUrl, setImageUrl] = useState("")

  // Helper function to show messages
  const showMessage = (type: 'error' | 'success', message: string) => {
    setMessageState({ type, message })
    // Auto-hide after 5 seconds
    setTimeout(() => {
      setMessageState({ type: null, message: "" })
    }, 5000)
  }

  // Function to manually hide message
  const hideMessage = () => {
    setMessageState({ type: null, message: "" })
  }

  // Add new phone number field
  const addPhoneNumber = () => {
    setPhoneNumbers([...phoneNumbers, ""])
  }

  // Remove phone number field
  const removePhoneNumber = (index: number) => {
    setPhoneNumbers(phoneNumbers.filter((_, i) => i !== index))
  }

  // Update specific phone number
  const updatePhoneNumber = (index: number, value: string) => {
    const updated = [...phoneNumbers]
    updated[index] = value
    setPhoneNumbers(updated)
  }

  // Save handlers
  const  saveTwilioCredentials = async () => {
    if (!twilioSid.trim()) {
      showMessage('error', 'Twilio SID is required')
      return
    }
    if (!twilioToken.trim()) {
      showMessage('error', 'Twilio Token is required')
      return
    }
    
    const response = await apiClient.addAccount(twilioSid, twilioToken)
    
    if(response.success)
    {
      showMessage('success', 'Twilio credentials saved successfully')
    }    
  }

  const getTwilioCrecentials = async () => {
    const response = await apiClient.getAccount()    
    setTwilioSid(response.data.account_sid)
    setTwilioToken(response.data.auth_token)
    return response.data;
  }

  const savePhoneNumbers = async () => {
    const validNumbers = phoneNumbers.filter(num => num.trim() !== "")
    if (validNumbers.length === 0) {
      showMessage('error', 'Please add at least one phone number')
      return
    }
    
    const response = await apiClient.addPhoneNumbers(validNumbers)
    
    if(response.success)
    {
      showMessage('success', `${validNumbers.length} phone number(s) saved successfully`)
    }  
  }

  const getPhoneNumbers = async () => {
    const response = await apiClient.getPhones()
    const numbers = response.data.map((item: { phone_number: string }) => item.phone_number);
    setPhoneNumbers(numbers);
    return response.data
  }

  const saveDuration = async () => {
    if (durationHours < 1) {
      showMessage('error', 'Duration must be at least 1 hour')
      return
    }
    
    const response = await apiClient.addDuration(durationHours)

    if(response.success)
    {
      showMessage('success', `Duration set to ${durationHours} Minute(s)`)
    }      
  }

  const getDuration = async () => {
    const response = await apiClient.getDurationVal()
    setDurationHours(response.data.hours)
    return response.data
  }

  const saveMessageBody = async () => {
    if (!messageBody.trim()) {
      showMessage('error', 'Please enter a message body')
      return
    }
    
    const response = await apiClient.addBodyContent(messageBody)
    if(response.success)
    {
      showMessage('success', 'Message body saved successfully')

      const response = await apiClient.addToogleOff(isMMS)
      if(response.success)
      {
        showMessage('success', 'State saved successfully')
      }    

    }          
  }

  const getMessageBody = async () => {
    const response = await apiClient.getBodyContent()
    setMessageBody(response.data.body)
    return response.data
  }

  const saveImageUrl = async () => {
    if (isMMS && !imageUrl.trim()) {
      showMessage('error', 'Please enter an image URL for MMS')
      return
    }
    
    const response = await apiClient.addImageUrl(imageUrl)
    if(response.success)
    {
      showMessage('success', 'Image URL saved successfully')
    }      
  }

  const getMessageUrl = async () => {
    const response = await apiClient.getBodyContent()
    if(response.data.media_urls != "")
    {
      setIsMMS(true)
      setImageUrl(response.data.media_urls)
    }    
    else{
      setIsMMS(false)
      setImageUrl("")
    }
    return response.data
  }

  useEffect(() => {
    getTwilioCrecentials();
    getPhoneNumbers();
    getDuration();
    getMessageBody();
    getMessageUrl();
  }, []);

  return (
    <div className="relative">
      {/* Custom Message Display - Top Right */}
      {messageState.type && (
        <div className="fixed top-4 right-4 z-50 max-w-md">
          <div className={`p-4 rounded-lg shadow-lg border-l-4 ${
            messageState.type === 'error' 
              ? 'bg-red-50 border-red-500 text-red-800' 
              : 'bg-green-50 border-green-500 text-green-800'
          }`}>
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0">
                {messageState.type === 'error' ? (
                  <AlertCircle className="h-5 w-5 text-red-500" />
                ) : (
                  <CheckCircle className="h-5 w-5 text-green-500" />
                )}
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium">{messageState.message}</p>
              </div>
              <button
                onClick={hideMessage}
                className="flex-shrink-0 ml-2 hover:opacity-70 transition-opacity"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-bold text-foreground">Settings</h2>
          <p className="text-muted-foreground">Configure your MMS campaign settings and preferences</p>
        </div>

      {/* Twilio Credentials */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Twilio Credentials
          </CardTitle>
          <CardDescription>Configure your Twilio account credentials</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="twilio-sid">Twilio SID</Label>
              <Input
                id="twilio-sid"
                type="text"
                placeholder="Enter your Twilio SID"
                value={twilioSid}
                onChange={(e) => setTwilioSid(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="twilio-token">Twilio Token</Label>
              <Input
                id="twilio-token"
                type="password"
                placeholder="Enter your Twilio Token"
                value={twilioToken}
                onChange={(e) => setTwilioToken(e.target.value)}
              />
            </div>
          </div>
          <Button onClick={saveTwilioCredentials} className="w-full md:w-auto">
            <Save className="h-4 w-4 mr-2" />
            Save Credentials
          </Button>
        </CardContent>
      </Card>

      {/* Phone Numbers */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Phone className="h-5 w-5" />
            Phone Numbers
          </CardTitle>
          <CardDescription>Add phone numbers for sending messages</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            {phoneNumbers.map((phone, index) => (
              <div key={index} className="flex items-center gap-2">
                <Input
                  type="tel"
                  placeholder="+1234567890"
                  value={phone}
                  onChange={(e) => updatePhoneNumber(index, e.target.value)}
                  className="flex-1"
                />
                {phoneNumbers.length > 1 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => removePhoneNumber(index)}
                  >
                    Remove
                  </Button>
                )}
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={addPhoneNumber}>
              Add Phone Number
            </Button>
            <Button onClick={savePhoneNumbers}>
              <Save className="h-4 w-4 mr-2" />
              Save Numbers
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Duration Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Duration Settings
          </CardTitle>
          <CardDescription>Set the duration for your campaigns</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="duration">Duration (Minutes)</Label>
            <div className="flex items-center gap-2">
              <Input
                id="duration"
                type="number"
                min="1"
                max="420"
                value={durationHours}
                onChange={(e) => setDurationHours(parseInt(e.target.value) || 1)}
                className="w-32"
              />
              <span className="text-sm text-muted-foreground">Minutes</span>
            </div>
          </div>
          <Button onClick={saveDuration}>
            <Save className="h-4 w-4 mr-2" />
            Save Duration
          </Button>
        </CardContent>
      </Card>

      {/* Message Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            Message Settings
          </CardTitle>
          <CardDescription>Configure your message content and type</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* SMS/MMS Toggle */}
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Message Type</Label>
              <p className="text-sm text-muted-foreground">
                Choose between SMS (text only) or MMS (with images)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-sm ${!isMMS ? 'font-medium' : 'text-muted-foreground'}`}>
                SMS
              </span>
              <Switch
                checked={isMMS}
                onCheckedChange={setIsMMS}
              />
              <span className={`text-sm ${isMMS ? 'font-medium' : 'text-muted-foreground'}`}>
                MMS
              </span>
            </div>
          </div>

          <Separator />

          {/* Message Body */}
          <div className="space-y-2">
            <Label htmlFor="message-body">Message Body</Label>
            <Textarea
              id="message-body"
              placeholder="Enter your message content here..."
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              rows={4}
            />
          </div>
          <Button onClick={saveMessageBody}>
            <Save className="h-4 w-4 mr-2" />
            Save Message
          </Button>

          {/* Image URL (only for MMS) */}
          {isMMS && (
            <>
              <Separator />
              <div className="space-y-2">
                <Label htmlFor="image-url" className="flex items-center gap-2">
                  <Image className="h-4 w-4" />
                  Image URL
                </Label>
                <Input
                  id="image-url"
                  type="url"
                  placeholder="https://example.com/image.jpg"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                />
                <p className="text-sm text-muted-foreground">
                  Enter the public URL of the image you want to include in your MMS
                </p>
              </div>
              <Button onClick={saveImageUrl}>
                <Save className="h-4 w-4 mr-2" />
                Save Image URL
              </Button>
            </>
          )}
        </CardContent>
      </Card>
      </div>
    </div>
  )
}
