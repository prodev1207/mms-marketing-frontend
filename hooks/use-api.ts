"use client"

import { useState, useEffect } from "react"
import { apiClient, type ApiResponse } from "@/lib/api"

export function useApi<T>(
  apiCall: () => Promise<ApiResponse<T>>,
  dependencies: any[] = [],
): {
  data: T | null
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
} {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await apiCall()

      if (response.success && response.data) {
        setData(response.data)
      } else {
        setError(response.error || "Unknown error occurred")
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, dependencies)

  return {
    data,
    loading,
    error,
    refetch: fetchData,
  }
}

export function useAuth() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem("authToken")
      if (token) {
        try {
          const response = await apiClient.getCurrentUser()
          if (response.success && response.data) {
            setUser(response.data)
          } else {
            // Clear invalid token
            localStorage.removeItem("authToken")
            localStorage.removeItem("userEmail")
            localStorage.removeItem("isAuthenticated")
          }
        } catch (error) {
          // Clear invalid token on network error
          localStorage.removeItem("authToken")
          localStorage.removeItem("userEmail")
          localStorage.removeItem("isAuthenticated")
        }
      }
      setLoading(false)
    }

    checkAuth()
  }, [])

  const login = async (email: string, password: string) => {
    const response = await apiClient.login(email, password)
    if (response.success && response.data) {
      localStorage.setItem("authToken", response.data.token)
      localStorage.setItem("userEmail", response.data.user.email)
      localStorage.setItem("isAuthenticated", "true")
      setUser(response.data.user)
      return { success: true }
    }
    return { success: false, error: response.error }
  }

  const logout = async () => {
    try {
      await apiClient.logout()
    } catch (error) {
      console.error("Logout error:", error)
    } finally {
      localStorage.removeItem("authToken")
      localStorage.removeItem("userEmail")
      localStorage.removeItem("isAuthenticated")
      setUser(null)
    }
  }

  return {
    user,
    loading,
    login,
    logout,
    isAuthenticated: !!user,
  }
}
