import { type NextRequest, NextResponse } from "next/server"

const twilioAccounts: any[] = []

export async function DELETE(request: NextRequest, { params }: { params: { accountId: string } }) {
  try {
    const accountIndex = twilioAccounts.findIndex((acc) => acc.id === params.accountId)

    if (accountIndex === -1) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 })
    }

    twilioAccounts.splice(accountIndex, 1)

    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: "Failed to delete account" }, { status: 500 })
  }
}
