"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts"
import { TrendingUp, MessageSquare, Users, Download } from "lucide-react"
import { apiClient, type Campaign } from "@/lib/api"

interface ReportData {
  date: string
  sent: number
  delivered: number
  failed: number
  contacts: number
}

export function ReportsOverview() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  
  const [timeRange, setTimeRange] = useState("7days")
  const [reportData, setReportData] = useState<ReportData[]>([])
  const [analyticsData, setAnalyticsData] = useState<any>(null)
  const [contactsCount, setContactsCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const loadData = async () => {
      try {
        // Load campaigns
        const campaignsResponse = await apiClient.getCampaigns()
        if (campaignsResponse.success && campaignsResponse.data) {
          // Handle both possible response formats
          const campaignsData = Array.isArray(campaignsResponse.data) 
            ? campaignsResponse.data 
            : campaignsResponse.data.campaigns || []
          setCampaigns(campaignsData)
        }

        // Generate report data
        const reportData = Array.isArray(campaignsResponse.data) 
          ? campaignsResponse.data 
          : campaignsResponse.data?.campaigns || []
        generateReportData(reportData, timeRange)
      } catch (error) {
        console.error("Failed to load data:", error)
      } finally {
        setIsLoading(false)
      }
    }

    loadData()
  }, [timeRange])

  const generateReportData = (campaigns: Campaign[], range: string) => {
    const days = range === "7days" ? 7 : range === "30days" ? 30 : 90
    const data: ReportData[] = []

    // If no campaigns, create empty data for the time range
    if (!campaigns || campaigns.length === 0) {
      for (let i = days - 1; i >= 0; i--) {
        const date = new Date()
        date.setDate(date.getDate() - i)
        data.push({
          date: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          sent: 0,
          delivered: 0,
          failed: 0,
          contacts: 0,
        })
      }
      setReportData(data)
      return
    }

    for (let i = days - 1; i >= 0; i--) {
      const date = new Date()
      date.setDate(date.getDate() - i)
      const dateStr = date.toISOString().split("T")[0]

      // Filter campaigns for this date - include all campaigns if date matching fails
      const dayCampaigns = campaigns.filter((campaign) => {
        if (!campaign.datetime) return true // Include campaigns without datetime
        try {
          const campaignDate = new Date(campaign.datetime).toISOString().split("T")[0]
          return campaignDate === dateStr
        } catch (error) {
          console.warn('Invalid campaign datetime:', campaign.datetime)
          return true // Include campaigns with invalid dates
        }
      })

      const sent = dayCampaigns.reduce((sum, campaign) => sum + (campaign.total || 0), 0)
      const failed = dayCampaigns.reduce((sum, campaign) => sum + (campaign.failure || 0), 0)
      const delivered = dayCampaigns.reduce((sum, campaign) => sum + (campaign.success || 0), 0)

      data.push({
        date: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        sent,
        delivered,
        failed,
        contacts: sent,
      })
    }

    setReportData(data)
  }

  const totalStats = campaigns && campaigns.length > 0 ? campaigns.reduce(
    (acc, campaign) => ({
      totalSent: acc.totalSent + (campaign.total || 0),
      totalDelivered: acc.totalDelivered + (campaign.success || 0),
      totalFailed: acc.totalFailed + (campaign.failure || 0),
      totalCampaigns: acc.totalCampaigns + 1,
    }),
    { totalSent: 0, totalDelivered: 0, totalFailed: 0, totalCampaigns: 0 },
  ) : { totalSent: 0, totalDelivered: 0, totalFailed: 0, totalCampaigns: 0 }

  const deliveryRate =
    totalStats.totalSent > 0 ? ((totalStats.totalDelivered / totalStats.totalSent) * 100).toFixed(1) : "0"

  const pieData = [
    { name: "Delivered", value: totalStats.totalDelivered, color: "#10b981" },
    { name: "Failed", value: totalStats.totalFailed, color: "#ef4444" },
  ]

  const exportReport = () => {
    const csvContent = [
      ["Date", "Messages Sent", "Delivered", "Failed", "Delivery Rate"],
      ...reportData.map((row) => [
        row.date,
        row.sent,
        row.delivered,
        row.failed,
        row.sent > 0 ? `${((row.delivered / row.sent) * 100).toFixed(1)}%` : "0%",
      ]),
    ]
      .map((row) => row.join(","))
      .join("\n")

    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `mms-report-${timeRange}.csv`
    a.click()
    window.URL.revokeObjectURL(url)
  }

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
          <h2 className="text-3xl font-bold text-foreground">Reports</h2>
          <p className="text-muted-foreground">Analytics and insights for your MMS campaigns</p>
        </div>
        <div className="flex items-center space-x-2">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7days">7 Days</SelectItem>
              <SelectItem value="30days">30 Days</SelectItem>
              <SelectItem value="90days">90 Days</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={exportReport}>
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Campaigns</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStats.totalCampaigns}</div>
            <p className="text-xs text-muted-foreground">All time campaigns</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Messages Sent</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStats.totalSent.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Total messages sent</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Delivery Rate</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{deliveryRate}%</div>
            <p className="text-xs text-muted-foreground">
              {totalStats.totalDelivered} delivered, {totalStats.totalFailed} failed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Contacts</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{contactsCount.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Total contacts in database</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="delivery">Delivery Analytics</TabsTrigger>
          <TabsTrigger value="campaigns">Campaign Performance</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Message Delivery Over Time</CardTitle>
                <CardDescription>Daily delivered and failed messages for the selected period</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={reportData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="delivered" fill="#10b981" name="Delivered" />
                    <Bar dataKey="failed" fill="#ef4444" name="Failed" />
                  </BarChart>
                </ResponsiveContainer>
                <div className="flex justify-center space-x-4 mt-4">
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                    <span className="text-sm">Delivered</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                    <span className="text-sm">Failed</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Delivery Status</CardTitle>
                <CardDescription>Overall delivery success rate</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex justify-center space-x-4 mt-4">
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                    <span className="text-sm">Delivered ({totalStats.totalDelivered})</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                    <span className="text-sm">Failed ({totalStats.totalFailed})</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="delivery" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Delivery Trends</CardTitle>
              <CardDescription>Track delivery success and failure rates over time</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <LineChart data={reportData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="delivered"
                    stroke="#10b981"
                    name="Delivered"
                    strokeWidth={3}
                    dot={{ fill: "#10b981", strokeWidth: 2, r: 4 }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="failed" 
                    stroke="#ef4444" 
                    name="Failed" 
                    strokeWidth={3}
                    dot={{ fill: "#ef4444", strokeWidth: 2, r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
              <div className="flex justify-center space-x-4 mt-4">
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                  <span className="text-sm">Delivered</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                  <span className="text-sm">Failed</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="campaigns" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Campaigns</CardTitle>
              <CardDescription>Performance of your latest MMS campaigns</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {campaigns && campaigns.length > 0 ? campaigns.slice(0, 10).map((campaign) => {
                  const deliveryRate = campaign.total
                    ? ((campaign.success / campaign.total) * 100).toFixed(1)
                    : "100"

                  return (
                    <div key={campaign.campaign_id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <h3 className="font-medium">Campaign {campaign.campaign_id}</h3>
                          <Badge variant="default">Completed</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">Duration: {campaign.duration}ms</p>
                        <div className="flex items-center space-x-4 text-xs text-muted-foreground">
                          <span>{new Date(campaign.datetime).toLocaleDateString()}</span>
                          <span>{campaign.total} total messages</span>
                          <span>{deliveryRate}% delivered</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold text-chart-4">{deliveryRate}%</div>
                        <div className="text-xs text-muted-foreground">Delivery Rate</div>
                      </div>
                    </div>
                  )
                }) : null}

                {(!campaigns || campaigns.length === 0) && (
                  <div className="text-center py-8 text-muted-foreground">
                    <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>No campaigns found. Create your first campaign to see reports.</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
