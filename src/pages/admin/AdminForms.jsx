import FormsManager from '../../components/FormsManager'
import { PageHeading } from '../dashboard/DashboardLayout'

/** Public forms for Joinlyy itself: partner enquiries, feedback, surveys. Only the forms you create here show up. */
export default function AdminForms() {
  return (
    <div>
      <PageHeading title="Public forms." italic="For Joinlyy.">
        Create forms with a shareable link and collect responses. These are your own forms, not creators’ forms.
      </PageHeading>
      <FormsManager />
    </div>
  )
}
