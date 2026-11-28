import FormsManager from '../../components/FormsManager'
import { PageHeading } from './DashboardLayout'

export default function Forms() {
  return (
    <div>
      <PageHeading title="Forms." italic="Ask, collect, follow up.">
        Build a form, share the link anywhere, and read every answer in a table. Name and an email or phone number are always collected.
      </PageHeading>
      <FormsManager />
    </div>
  )
}
