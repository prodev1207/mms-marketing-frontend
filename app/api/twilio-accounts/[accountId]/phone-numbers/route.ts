import { type NextRequest, NextResponse } from "next/server"

const twilioAccounts: any[] = []

export async function POST(request: NextRequest, { params }: { params: { accountId: string } }) {
  try {
    const body = await request.json()
    const { phoneNumber, friendlyName, dailyLimit } = body

    const account = twilioAccounts.find((acc) => acc.id === params.accountId)

    if (!account) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 })
    }

    // Validate phone number format
    if (!phoneNumber || !phoneNumber.startsWith("+")) {
      return NextResponse.json({ error: "Invalid phone number format" }, { status: 400 })
    }

    // Test if phone number exists in Twilio account
    let status = "active"
    let capabilities: string[] = []

    try {
      const twilio = require("twilio")(account.accountSid, account.authToken)
      const phoneNumberInfo = await twilio.incomingPhoneNumbers.list({ phoneNumber })

      if (phoneNumberInfo.length > 0) {
        capabilities = phoneNumberInfo[0].capabilities
      } else {
        status = "pending" // Phone number not found in account
      }
    } catch (error) {
      status = "error"
    }

    const newPhoneNumber = {
      id: `phone_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      phoneNumber,
      friendlyName: friendlyName || phoneNumber,
      status,
      capabilities,
      dailyLimit: dailyLimit || 1600,
      dailySent: 0,
    }

    account.phoneNumbers.push(newPhoneNumber)

    return NextResponse.json({ success: true, phoneNumber: newPhoneNumber })
  } catch (error) {
    console.error("Failed to add phone number:", error)
    return NextResponse.json({ error: "Failed to add phone number" }, { status: 500 })
  }
}
