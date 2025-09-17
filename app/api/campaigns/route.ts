import { type NextRequest, NextResponse } from "next/server"

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8000"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const page = searchParams.get("page") || "1"
    const limit = searchParams.get("limit") || "50"

    const response = await fetch(`${BACKEND_URL}/campaigns?page=${page}&limit=${limit}`, {
      headers: {
        Authorization: request.headers.get("authorization") || "",
      },
    })

    const result = await response.json()

    if (!response.ok) {
      return NextResponse.json({ error: result.detail || "Failed to fetch campaigns" }, { status: response.status })
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error("Campaigns fetch error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const response = await fetch(`${BACKEND_URL}/campaigns`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: request.headers.get("authorization") || "",
      },
      body: JSON.stringify(body),
    })

    const result = await response.json()

    if (!response.ok) {
      return NextResponse.json({ error: result.detail || "Failed to create campaign" }, { status: response.status })
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error("Campaign creation error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
