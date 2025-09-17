import { type NextRequest, NextResponse } from "next/server"

const twilioAccounts: any[] = []

export async function GET() {
  try {
    return NextResponse.json({ accounts: twilioAccounts })
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch accounts" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, accountSid, authToken, dailyLimit } = body

    // Validate required fields
    if (!name || !accountSid || !authToken) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Test Twilio credentials
    let status = "active"
    try {
      const body = {
        name: name,
        accountSid: accountSid,
        authToken: authToken
      }

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/twilio`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      })

      const data = await response.json()
    } catch (error) {
      status = "error"
    }

    const newAccount = {
      id: `acc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name,
      accountSid,
      authToken,
      status,
      phoneNumbers: [],
      dailyLimit: dailyLimit || 8000,
      dailySent: 0,
      createdAt: new Date().toISOString(),
    }

    twilioAccounts.push(newAccount)

    return NextResponse.json({
      success: true,
      account: { ...newAccount, authToken: undefined }, // Don't return auth token
    })
  } catch (error) {
    console.error("Failed to add Twilio account:", error)
    return NextResponse.json({ error: "Failed to add account" }, { status: 500 })
  }
}
