import {requireUser} from "@/lib/auth";
import {SettingsPanel} from "@/components/settings-panel";
export default async function SettingsPage(){const {email,claims}=await requireUser(),meta=claims.app_metadata as Record<string,unknown>|undefined;return <div className="page-wrap"><div className="page-heading"><div><div className="eyebrow">Account</div><h1>Account</h1><p>View your account details.</p></div></div><SettingsPanel email={email} role={meta?.role==="admin"?"Admin":"Member"}/></div>}
