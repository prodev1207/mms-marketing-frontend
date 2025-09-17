import { type NextRequest, NextResponse } from "next/server"

// Twilio configuration - these would be environment variables in production
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN
const TWILIO_PHONE_NUMBER = process.env.TWILIO_PHONE_NUMBER

interface SendMmsRequest {
  campaignName: string
  message: string
  recipients: Array<{ name: string; phone: string }>
  imageUrl?: string
}

export async function POST(request: NextRequest) {
  try {
    const body: SendMmsRequest = await request.json()
    const { campaignName, message, recipients, imageUrl } = body

    // Validate required fields
    if (!campaignName || !recipients || recipients.length === 0) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    if (!message && !imageUrl) {
      return NextResponse.json({ error: "Message must contain text or image" }, { status: 400 })
    }

    // Check if Twilio credentials are configured
    if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_PHONE_NUMBER) {
      // For demo purposes, simulate successful sending
      console.log("Twilio not configured - simulating MMS send")

      const results = recipients.map((recipient) => ({
        to: recipient.phone,
        name: recipient.name,
        status: "sent",
        messageId: `demo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      }))

      return NextResponse.json({
        success: true,
        campaignId: `campaign_${Date.now()}`,
        results,
        message: "Demo mode: MMS sending simulated successfully",
      })
    }

    // Initialize Twilio client
    const twilio = require("twilio")(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)

    const results = []
    const errors = []

    // Send MMS to each recipient
    for (const recipient of recipients) {
      try {
        const messageOptions: any = {
          from: TWILIO_PHONE_NUMBER,
          to: recipient.phone,
          body: message,
        }

        // Add media if image is provided
        if (imageUrl) {
          messageOptions.mediaUrl = [imageUrl]
        }

        const twilioMessage = await twilio.messages.create(messageOptions)

        results.push({
          to: recipient.phone,
          name: recipient.name,
          status: "sent",
          messageId: twilioMessage.sid,
        })

        // Add small delay to avoid rate limiting
        await new Promise((resolve) => setTimeout(resolve, 100))
      } catch (error) {
        console.error(`Failed to send MMS to ${recipient.phone}:`, error)
        errors.push({
          to: recipient.phone,
          name: recipient.name,
          error: error instanceof Error ? error.message : "Unknown error",
        })
      }
    }

    return NextResponse.json({
      success: true,
      campaignId: `campaign_${Date.now()}`,
      results,
      errors,
      totalSent: results.length,
      totalFailed: errors.length,
    })
  } catch (error) {
    console.error("MMS sending error:", error)
    return NextResponse.json(
      { error: "Failed to send MMS", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    )
  }
}
