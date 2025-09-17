"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Upload, MessageSquare, BarChart3, LogOut, Send, Settings } from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarProvider,
  SidebarTrigger,
  SidebarInset,
} from "@/components/ui/sidebar"
import { useIsMobile } from "@/hooks/use-mobile"
import { apiClient } from "@/lib/api"

interface DashboardLayoutProps {
  children: React.ReactNode
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [userEmail, setUserEmail] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()
  const isMobile = useIsMobile()

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem("authToken")

      if (token) {
        try {
          const response = await apiClient.getCurrentUser()

          if (response.success && response.data) {
            setIsAuthenticated(true)
            setUserEmail(response.data.email)
          } else {
            localStorage.removeItem("authToken")
            localStorage.removeItem("userEmail")
            localStorage.removeItem("isAuthenticated")
            router.push("/")
          }
        } catch (error) {
          localStorage.removeItem("authToken")
          localStorage.removeItem("userEmail")
          localStorage.removeItem("isAuthenticated")
          router.push("/")
        }
      } else {
        router.push("/")
      }

      setIsLoading(false)
    }

    checkAuth()
  }, [router])

  const handleLogout = async () => {
    try {
      await apiClient.logout()
    } catch (error) {
      console.error("Logout error:", error)
    } finally {
      localStorage.removeItem("authToken")
      localStorage.removeItem("userEmail")
      localStorage.removeItem("isAuthenticated")
      router.push("/")
    }
  }

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  const navigationItems = [
    { icon: Settings, label: "Settings", href: "/dashboard" },
    { icon: Upload, label: "Upload Leads", href: "/dashboard/upload" },
    // { icon: MessageSquare, label: "Compose MMS", href: "/dashboard/compose" },
    // { icon: Send, label: "Campaigns", href: "/dashboard/campaigns" },
    { icon: BarChart3, label: "Reports", href: "/dashboard/reports" },
    // { icon: Settings, label: "Accounts", href: "/dashboard/accounts" },
  ]

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <Sidebar variant="inset" collapsible="offcanvas">
          <SidebarHeader className="border-b border-border">
            <div className="flex items-center gap-2 px-2 py-2">
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <MessageSquare className="size-4" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">MMS Platform</span>
                <span className="truncate text-xs text-muted-foreground">Enterprise Edition</span>
              </div>
            </div>
          </SidebarHeader>

          <SidebarContent>
            <SidebarMenu>
              {navigationItems.map((item) => {
                const IconComponent = item.icon
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      onClick={() => router.push(item.href)}
                      className="w-full h-12 px-4 py-3 text-base font-medium"
                    >
                      <IconComponent className="size-5" />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarContent>

          <SidebarFooter className="border-t border-border">
            <SidebarMenu>
              <SidebarMenuItem>
                <div className="flex items-center gap-2 px-4 py-3 text-sm">
                  <div className="flex-1 truncate">
                    <p className="font-medium truncate">{userEmail}</p>
                    <p className="text-xs text-muted-foreground">Administrator</p>
                  </div>
                </div>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={handleLogout}
                  className="w-full h-12 px-4 py-3 text-base font-medium text-destructive hover:text-destructive"
                >
                  <LogOut className="size-5" />
                  <span>Logout</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>

        <SidebarInset>
          <header className="flex h-16 shrink-0 items-center gap-2 border-b border-border bg-background px-4">
            <SidebarTrigger className="-ml-1" />
            <div className="flex items-center gap-2 flex-1">
              <h1 className="text-lg font-semibold md:text-xl">MMS Platform</h1>
            </div>
            <div className="flex items-center gap-2">
              {!isMobile && <span className="text-sm text-muted-foreground hidden sm:block">{userEmail}</span>}
              <Button
                variant="outline"
                size={isMobile ? "sm" : "default"}
                onClick={handleLogout}
                className="gap-2 bg-transparent"
              >
                <LogOut className="h-4 w-4" />
                {!isMobile && "Logout"}
              </Button>
            </div>
          </header>

          <main className="flex-1 overflow-auto p-4 md:p-6">{children}</main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  )
}
