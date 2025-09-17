"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { MessageSquare, Calendar, TrendingUp, Search, Plus } from "lucide-react"
import { useRouter } from "next/navigation"
import { apiClient, type Campaign } from "@/lib/api"

export function CampaignsOverview() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const loadCampaigns = async () => {
      try {
        const response = await apiClient.getCampaigns()
        if (response.success && response.data) {
          setCampaigns(response.data.campaigns)
        }
      } catch (error) {
        console.error("Failed to load campaigns:", error)
      } finally {
        setIsLoading(false)
      }
    }

    loadCampaigns()
  }, [])

  const filteredCampaigns = campaigns.filter((campaign) => {
    const matchesSearch =
      campaign.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      campaign.message.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === "all" || campaign.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const totalStats = campaigns.reduce(
    (acc, campaign) => ({
      totalSent: acc.totalSent + (campaign.sent_count || 0),
      totalDelivered: acc.totalDelivered + (campaign.sent_count || 0) - (campaign.failed_count || 0),
      totalFailed: acc.totalFailed + (campaign.failed_count || 0),
    }),
    { totalSent: 0, totalDelivered: 0, totalFailed: 0 },
  )

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-foreground">Campaigns</h2>
          <p className="text-muted-foreground">Manage and track your MMS campaigns</p>
        </div>
        <Button onClick={() => router.push("/dashboard/compose")}>
          <Plus className="h-4 w-4 mr-2" />
          New Campaign
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Campaigns</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{campaigns.length}</div>
            <p className="text-xs text-muted-foreground">All campaigns created</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Messages Sent</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStats.totalSent.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Total messages delivered</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {totalStats.totalSent > 0 ? ((totalStats.totalDelivered / totalStats.totalSent) * 100).toFixed(1) : "0"}%
            </div>
            <p className="text-xs text-muted-foreground">Average delivery rate</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">This Month</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {
                campaigns.filter((c) => {
                  const campaignDate = new Date(c.sentAt)
                  const now = new Date()
                  return campaignDate.getMonth() === now.getMonth() && campaignDate.getFullYear() === now.getFullYear()
                }).length
              }
            </div>
            <p className="text-xs text-muted-foreground">Campaigns this month</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Campaign List</CardTitle>
          <CardDescription>Search and filter your campaigns</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex space-x-4 mb-6">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search campaigns..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="flex space-x-2">
              <Button
                variant={statusFilter === "all" ? "default" : "outline"}
                size="sm"
                onClick={() => setStatusFilter("all")}
              >
                All
              </Button>
              <Button
                variant={statusFilter === "sent" ? "default" : "outline"}
                size="sm"
                onClick={() => setStatusFilter("sent")}
              >
                Sent
              </Button>
              <Button
                variant={statusFilter === "draft" ? "default" : "outline"}
                size="sm"
                onClick={() => setStatusFilter("draft")}
              >
                Draft
              </Button>
            </div>
          </div>

          <div className="space-y-4">
            {filteredCampaigns.map((campaign) => {
              const deliveryRate = campaign.sent_count
                ? (((campaign.sent_count - (campaign.failed_count || 0)) / campaign.sent_count) * 100).toFixed(1)
                : "100"

              return (
                <div key={campaign.id} className="border rounded-lg p-6 hover:bg-muted/50 transition-colors">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-2">
                        <h3 className="text-lg font-semibold">{campaign.name}</h3>
                        <Badge variant={campaign.status === "sent" ? "default" : "secondary"}>{campaign.status}</Badge>
                        {campaign.hasImage && (
                          <Badge variant="outline" className="text-xs">
                            📷 Image
                          </Badge>
                        )}
                      </div>

                      <p className="text-muted-foreground mb-4 line-clamp-2">{campaign.message}</p>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <div className="text-muted-foreground">Sent Date</div>
                          <div className="font-medium">
                            {new Date(campaign.sentAt).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Recipients</div>
                          <div className="font-medium">{(campaign.sent_count || 0).toLocaleString()}</div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Delivered</div>
                          <div className="font-medium text-green-600">
                            {(campaign.sent_count || 0) - (campaign.failed_count || 0)}.toLocaleString()
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Success Rate</div>
                          <div className="font-medium">{deliveryRate}%</div>
                        </div>
                      </div>
                    </div>

                    <div className="text-right ml-4">
                      <div className="text-2xl font-bold text-chart-1">{deliveryRate}%</div>
                      <div className="text-xs text-muted-foreground">Delivery Rate</div>
                    </div>
                  </div>
                </div>
              )
            })}

            {filteredCampaigns.length === 0 && (
              <div className="text-center py-12">
                <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-medium text-foreground mb-2">No campaigns found</h3>
                <p className="text-muted-foreground mb-4">
                  {searchTerm || statusFilter !== "all"
                    ? "Try adjusting your search or filter criteria."
                    : "Create your first MMS campaign to get started."}
                </p>
                <Button onClick={() => router.push("/dashboard/compose")}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Campaign
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
