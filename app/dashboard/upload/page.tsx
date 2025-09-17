import { DashboardLayout } from "@/components/dashboard-layout"
import { CsvUpload } from "@/components/csv-upload"

export default function UploadPage() {
  return (
    <DashboardLayout>
      <CsvUpload />
    </DashboardLayout>
  )
}
