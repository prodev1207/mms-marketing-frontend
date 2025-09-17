"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Trash2, Plus, Settings, CheckCircle, XCircle, AlertCircle } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { DashboardLayout } from "@/components/dashboard-layout"
import { apiClient } from "@/lib/api"

interface TwilioAccount {
  id: string
  name: string
  accountSid: string
  authToken: string
  status: "active" | "inactive" | "error"
  phoneNumbers: PhoneNumber[]
  dailyLimit: number
  dailySent: number
  createdAt: string
}

interface PhoneNumber {
  id: string
  phoneNumber: string
  friendlyName: string
  status: "active" | "inactive" | "pending"
  capabilities: string[]
  dailyLimit: number
  dailySent: number
}

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<TwilioAccount[]>([])
  const [isAddingAccount, setIsAddingAccount] = useState(false)
  const [isAddingPhone, setIsAddingPhone] = useState(false)
  const [selectedAccountId, setSelectedAccountId] = useState<string>("")
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  const [newAccount, setNewAccount] = useState({
    name: "",
    accountSid: "",
    authToken: "",
    dailyLimit: 8000,
  })

  const [newPhone, setNewPhone] = useState({
    phoneNumber: "",
    friendlyName: "",
    dailyLimit: 1600,
  })

  useEffect(() => {
    loadAccounts()
  }, [])

  const loadAccounts = async () => {
    try {
      const response = await fetch("/api/twilio-accounts")
      if (response.ok) {
        const data = await response.json()
        setAccounts(data.accounts || [])
      }
    } catch (error) {
      console.error("Failed to load accounts:", error)
    }
  }

  // const addAccount = async () => {
  //   if (!newAccount.name || !newAccount.accountSid || !newAccount.authToken) {
  //     toast({
  //       title: "Error",
  //       description: "Please fill in all required fields",
  //       variant: "destructive",
  //     })
  //     return
  //   }

  //   setLoading(true)
  //   try {      
  //     const response = await fetch("/api/twilio-accounts", {
  //       method: "POST",
  //       headers: { "Content-Type": "application/json" },
  //       body: JSON.stringify(newAccount),
  //     })
  //     const response = await apiClient.bulkCreateContacts(newAccount)

  //     if (response.ok) {
  //       await loadAccounts()
  //       setIsAddingAccount(false)
  //       setNewAccount({ name: "", accountSid: "", authToken: "", dailyLimit: 8000 })
  //       toast({
  //         title: "Success",
  //         description: "Twilio account added successfully",
  //       })
  //     } else {
  //       const error = await response.json()
  //       toast({
  //         title: "Error",
  //         description: error.message || "Failed to add account",
  //         variant: "destructive",
  //       })
  //     }
  //   } catch (error) {
  //     toast({
  //       title: "Error",
  //       description: "Failed to add account",
  //       variant: "destructive",
  //     })
  //   } finally {
  //     setLoading(false)
  //   }
  // }

  const addPhoneNumber = async () => {
    if (!newPhone.phoneNumber || !selectedAccountId) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      })
      return
    }

    setLoading(true)
    try {
      const response = await fetch(`/api/twilio-accounts/${selectedAccountId}/phone-numbers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newPhone),
      })

      if (response.ok) {
        await loadAccounts()
        setIsAddingPhone(false)
        setNewPhone({ phoneNumber: "", friendlyName: "", dailyLimit: 1600 })
        toast({
          title: "Success",
          description: "Phone number added successfully",
        })
      } else {
        const error = await response.json()
        toast({
          title: "Error",
          description: error.message || "Failed to add phone number",
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to add phone number",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const testAccount = async (accountId: string) => {
    setLoading(true)
    try {
      const response = await fetch(`/api/twilio-accounts/${accountId}/test`, {
        method: "POST",
      })

      const result = await response.json()
      toast({
        title: result.success ? "Success" : "Error",
        description: result.message,
        variant: result.success ? "default" : "destructive",
      })

      if (result.success) {
        await loadAccounts()
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to test account",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const deleteAccount = async (accountId: string) => {
    if (!confirm("Are you sure you want to delete this account?")) return

    try {
      const response = await fetch(`/api/twilio-accounts/${accountId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        await loadAccounts()
        toast({
          title: "Success",
          description: "Account deleted successfully",
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete account",
        variant: "destructive",
      })
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "active":
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case "error":
        return <XCircle className="h-4 w-4 text-red-500" />
      default:
        return <AlertCircle className="h-4 w-4 text-yellow-500" />
    }
  }

  const totalDailyCapacity = accounts.reduce(
    (sum, account) => sum + account.phoneNumbers.reduce((phoneSum, phone) => phoneSum + phone.dailyLimit, 0),
    0,
  )

  const totalDailySent = accounts.reduce(
    (sum, account) => sum + account.phoneNumbers.reduce((phoneSum, phone) => phoneSum + phone.dailySent, 0),
    0,
  )

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold">Twilio Account Management</h1>
            <p className="text-muted-foreground">
              Manage multiple Twilio accounts and 10DLC phone numbers for enterprise-scale MMS campaigns
            </p>
          </div>
          <Dialog open={isAddingAccount} onOpenChange={setIsAddingAccount}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Account
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Twilio Account</DialogTitle>
                <DialogDescription>Add a new Twilio account to increase your MMS sending capacity</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="name">Account Name</Label>
                  <Input
                    id="name"
                    placeholder="e.g., Production Account 1"
                    value={newAccount.name}
                    onChange={(e) => setNewAccount({ ...newAccount, name: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="accountSid">Account SID</Label>
                  <Input
                    id="accountSid"
                    placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                    value={newAccount.accountSid}
                    onChange={(e) => setNewAccount({ ...newAccount, accountSid: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="authToken">Auth Token</Label>
                  <Input
                    id="authToken"
                    type="password"
                    placeholder="Your Twilio Auth Token"
                    value={newAccount.authToken}
                    onChange={(e) => setNewAccount({ ...newAccount, authToken: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="dailyLimit">Daily Limit</Label>
                  <Input
                    id="dailyLimit"
                    type="number"
                    placeholder="8000"
                    value={newAccount.dailyLimit}
                    onChange={(e) => setNewAccount({ ...newAccount, dailyLimit: Number.parseInt(e.target.value) || 0 })}
                  />
                </div>
                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setIsAddingAccount(false)}>
                    Cancel
                  </Button>
                  <Button onClick={addAccount} disabled={loading}>
                    {loading ? "Adding..." : "Add Account"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Accounts</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{accounts.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Phone Numbers</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {accounts.reduce((sum, account) => sum + account.phoneNumbers.length, 0)}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Daily Capacity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalDailyCapacity.toLocaleString()}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Today's Usage</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalDailySent.toLocaleString()}</div>
              <div className="text-xs text-muted-foreground">
                {totalDailyCapacity > 0 ? Math.round((totalDailySent / totalDailyCapacity) * 100) : 0}% of capacity
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Accounts List */}
        <div className="space-y-4">
          {accounts.map((account) => (
            <Card key={account.id}>
              <CardHeader>
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div className="flex items-center space-x-3">
                    {getStatusIcon(account.status)}
                    <div>
                      <CardTitle className="text-lg">{account.name}</CardTitle>
                      <CardDescription>
                        {account.accountSid} • {account.phoneNumbers.length} phone numbers
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Badge variant={account.status === "active" ? "default" : "destructive"}>{account.status}</Badge>
                    <Button variant="outline" size="sm" onClick={() => testAccount(account.id)} disabled={loading}>
                      <Settings className="h-4 w-4 mr-1" />
                      Test
                    </Button>
                    <Dialog open={isAddingPhone} onOpenChange={setIsAddingPhone}>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm" onClick={() => setSelectedAccountId(account.id)}>
                          <Plus className="h-4 w-4 mr-1" />
                          Add Phone
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Add Phone Number</DialogTitle>
                          <DialogDescription>Add a 10DLC phone number to {account.name}</DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div>
                            <Label htmlFor="phoneNumber">Phone Number</Label>
                            <Input
                              id="phoneNumber"
                              placeholder="+1234567890"
                              value={newPhone.phoneNumber}
                              onChange={(e) => setNewPhone({ ...newPhone, phoneNumber: e.target.value })}
                            />
                          </div>
                          <div>
                            <Label htmlFor="friendlyName">Friendly Name</Label>
                            <Input
                              id="friendlyName"
                              placeholder="e.g., Marketing Line 1"
                              value={newPhone.friendlyName}
                              onChange={(e) => setNewPhone({ ...newPhone, friendlyName: e.target.value })}
                            />
                          </div>
                          <div>
                            <Label htmlFor="phoneDailyLimit">Daily Limit</Label>
                            <Input
                              id="phoneDailyLimit"
                              type="number"
                              placeholder="1600"
                              value={newPhone.dailyLimit}
                              onChange={(e) =>
                                setNewPhone({ ...newPhone, dailyLimit: Number.parseInt(e.target.value) || 0 })
                              }
                            />
                          </div>
                          <div className="flex justify-end space-x-2">
                            <Button variant="outline" onClick={() => setIsAddingPhone(false)}>
                              Cancel
                            </Button>
                            <Button onClick={addPhoneNumber} disabled={loading}>
                              {loading ? "Adding..." : "Add Phone Number"}
                            </Button>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                    <Button variant="outline" size="sm" onClick={() => deleteAccount(account.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Daily Sent:</span>
                      <span className="ml-2 font-medium">{account.dailySent.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Daily Limit:</span>
                      <span className="ml-2 font-medium">{account.dailyLimit.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Usage:</span>
                      <span className="ml-2 font-medium">
                        {account.dailyLimit > 0 ? Math.round((account.dailySent / account.dailyLimit) * 100) : 0}%
                      </span>
                    </div>
                  </div>

                  {account.phoneNumbers.length > 0 && (
                    <div>
                      <h4 className="font-medium mb-2">Phone Numbers</h4>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                        {account.phoneNumbers.map((phone) => (
                          <div key={phone.id} className="flex items-center justify-between p-3 border rounded-lg">
                            <div className="flex items-center space-x-3">
                              {getStatusIcon(phone.status)}
                              <div>
                                <div className="font-medium">{phone.phoneNumber}</div>
                                <div className="text-sm text-muted-foreground">{phone.friendlyName}</div>
                              </div>
                            </div>
                            <div className="text-right text-sm">
                              <div>
                                {phone.dailySent} / {phone.dailyLimit}
                              </div>
                              <div className="text-muted-foreground">
                                {phone.dailyLimit > 0 ? Math.round((phone.dailySent / phone.dailyLimit) * 100) : 0}%
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {accounts.length === 0 && (
          <Card>
            <CardContent className="text-center py-8">
              <p className="text-muted-foreground mb-4">No Twilio accounts configured yet.</p>
              <Button onClick={() => setIsAddingAccount(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Your First Account
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  )
}
