// API client for FastAPI backend integration
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8088"

interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

interface Contact {
  id?: string
  name: string
  phone: string
  email?: string
  created_at?: string
  updated_at?: string
}

interface Campaign {
  campaign_id: string
  total: number
  success: number
  failure?: number
  datetime: string
  duration: number
}

interface User {
  id: string
  email: string
  name?: string
  created_at: string
}

class ApiClient {
  private getAuthHeaders(): HeadersInit {
    const token = localStorage.getItem("authToken")
    return {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    }
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers: {
          ...this.getAuthHeaders(),
          ...options.headers,
        },
      })

      const data = await response.json()

      if (!response.ok) {
        return {
          success: false,
          error: data.detail || data.error || "Request failed",
        }
      }

      return {
        success: true,
        data: data.data || data,
        message: data.message,
      }
    } catch (error) {
      console.error("API request failed:", error)
      return {
        success: false,
        error: error instanceof Error ? error.message : "Network error",
      }
    }
  }

  // Authentication endpoints
  async login(email: string, password: string) {
    return this.request("/api/v1/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    })
  }

  async register(email: string, password: string, name?: string, companyName?: string): Promise<ApiResponse<User>> {
    return this.request("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify({
        username: email, // Backend expects username field
        email,
        password,
        full_name: name,
        company_name: companyName,
      }),
    })
  }

  async logout(): Promise<ApiResponse<null>> {
    return this.request("/api/v1/auth/logout", { method: "POST" })
  }

  async getCurrentUser(): Promise<ApiResponse<User>> {
    return this.request("/api/v1/auth/me")
  }

  // Contact management endpoints
  async getContacts(page = 1, limit = 100): Promise<ApiResponse<{ contacts: Contact[]; total: number }>> {
    return this.request(`/api/v1/contacts?page=${page}&limit=${limit}`)
  }

  async createContact(contact: Omit<Contact, "id">): Promise<ApiResponse<Contact>> {
    return this.request("/api/v1/contacts", {
      method: "POST",
      body: JSON.stringify(contact),
    })
  }

  async bulkCreateContacts(contacts: Omit<Contact, "id">[]): Promise<ApiResponse<{ created: number; errors: any[] }>> {
    return this.request("/api/v1/contacts/bulk", {
      method: "POST",
      body: JSON.stringify({ contacts }),
    })
  }

  async updateContact(id: string, contact: Partial<Contact>): Promise<ApiResponse<Contact>> {
    return this.request(`/api/v1/contacts/${id}`, {
      method: "PUT",
      body: JSON.stringify(contact),
    })
  }

  async deleteContact(id: string): Promise<ApiResponse<null>> {
    return this.request(`/api/v1/contacts/${id}`, { method: "DELETE" })
  }

  // Campaign management endpoints
  async getCampaigns(): Promise<ApiResponse<{ campaigns: Campaign[]; total: number }>> {
    return this.request(`/api/v1/campaigns`)
  }

  async createCampaign(campaign: Omit<Campaign, "id">): Promise<ApiResponse<Campaign>> {
    return this.request("/api/v1/campaigns", {
      method: "POST",
      body: JSON.stringify(campaign),
    })
  }

  async updateCampaign(id: string, campaign: Partial<Campaign>): Promise<ApiResponse<Campaign>> {
    return this.request(`/api/v1/campaigns/${id}`, {
      method: "PUT",
      body: JSON.stringify(campaign),
    })
  }

  async deleteCampaign(id: string): Promise<ApiResponse<null>> {
    return this.request(`/api/v1/campaigns/${id}`, { method: "DELETE" })
  }

  // MMS sending endpoints
  async sendMms(campaignId: string, recipients: string[]): Promise<ApiResponse<{ job_id: string }>> {
    return this.request(`/api/v1/campaigns/${campaignId}/send`, {
      method: "POST",
      body: JSON.stringify({ recipients }),
    })
  }

  async getMmsStatus(jobId: string): Promise<ApiResponse<{ status: string; progress: number; results: any[] }>> {
    return this.request(`/api/v1/mms/status/${jobId}`)
  }

  // File upload endpoints
  async uploadImage(file: File): Promise<ApiResponse<{ url: string; filename: string }>> {
    const formData = new FormData()
    formData.append("file", file)

    return this.request("/api/v1/upload/image", {
      method: "POST",
      body: formData,
      headers: {
        Authorization: `Bearer ${localStorage.getItem("authToken")}`,
      },
    })
  }

  async addAccount(sid: string, token: string){
    return this.request("/api/v1/twilio", {
      method: "POST",
      body: JSON.stringify({
        account_sid: sid,
        auth_token: token
      }),
    })
  }

  async getAccount(){
    return this.request("/api/v1/twilio", {
      method: "GET",
    })
  }

  async addPhoneNumbers(phoneNumber: Array<string>){
    return this.request("/api/v1/twilio/phone", {
      method: "POST",
      body: JSON.stringify(phoneNumber),
    })
  }

  async getPhones(){
    return this.request("/api/v1/twilio/phone", {
      method: "GET",
    })
  }

  async addDuration(duration: number){
    return this.request("/api/v1/campaigns/duration", {
      method: "POST",
      body: JSON.stringify({
        duration: duration
      }),
    })
  }

  async getDurationVal(){
    return this.request("/api/v1/campaigns/duration", {
      method: "GET",
    })
  }

  async addBodyContent(bodyContent:string) {
    return this.request("/api/v1/messages/content", {
      method: "POST",
      body: JSON.stringify({
        message: bodyContent
      }),
    })
  }

  async getBodyContent() {
    return this.request("/api/v1/messages/content", {
      method: "GET",
    })
  }

  async addImageUrl(url: string) {
    return this.request("/api/v1/messages/image", {
      method: "POST",
      body: JSON.stringify({
        image: url
      }),
    })
  }

  async addToogleOff(state: boolean) {
    return this.request("/api/v1/messages/state", {
      method: "POST",
      body: JSON.stringify({
        state: state
      }),
    })
  }

  // Analytics endpoints
  async getAnalytics(
    startDate?: string,
    endDate?: string,
  ): Promise<ApiResponse<{ campaigns: number; messages_sent: number; delivery_rate: number; daily_stats: any[] }>> {
    const params = new URLSearchParams()
    if (startDate) params.append("start_date", startDate)
    if (endDate) params.append("end_date", endDate)

    return this.request(`/api/v1/analytics?${params.toString()}`)
  }

  async getCampaignAnalytics(campaignId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/v1/analytics/campaigns/${campaignId}`)
  }
}

export const apiClient = new ApiClient()
export type { Contact, Campaign, User, ApiResponse }
