import { type NextRequest, NextResponse } from "next/server"

const twilioAccounts: any[] = []

export async function POST(request: NextRequest, { params }: { params: { accountId: string } }) {
  try {
    const account = twilioAccounts.find((acc) => acc.id === params.accountId)

    if (!account) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 })
    }

    // Test Twilio connection
    try {
      const twilio = require("twilio")(account.accountSid, account.authToken)
      const accountInfo = await twilio.api.accounts(account.accountSid).fetch()

      // Update account status
      account.status = "active"

      return NextResponse.json({
        success: true,
        message: `Connection successful! Account: ${accountInfo.friendlyName}`,
        accountInfo: {
          friendlyName: accountInfo.friendlyName,
          status: accountInfo.status,
          type: accountInfo.type,
        },
      })
    } catch (error) {
      account.status = "error"
      return NextResponse.json({
        success: false,
        message: `Connection failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      })
    }
  } catch (error) {
    return NextResponse.json({ error: "Failed to test account" }, { status: 500 })
  }
}
