import { type NextRequest, NextResponse } from "next/server"

// Proxy authentication requests to FastAPI backend
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8000"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action, ...data } = body

    let endpoint = ""
    switch (action) {
      case "login":
        endpoint = "/auth/login"
        break
      case "register":
        endpoint = "/auth/register"
        break
      case "logout":
        endpoint = "/auth/logout"
        break
      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }

    // Forward request to FastAPI backend
    const response = await fetch(`${BACKEND_URL}${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Forward authorization header if present
        ...(request.headers.get("authorization") && {
          Authorization: request.headers.get("authorization")!,
        }),
      },
      body: JSON.stringify(data),
    })

    const result = await response.json()

    if (!response.ok) {
      return NextResponse.json({ error: result.detail || "Authentication failed" }, { status: response.status })
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error("Auth proxy error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
