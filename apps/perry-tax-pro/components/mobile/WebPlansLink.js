import Icon from "@/components/Icon";
import { plansOnWeb } from "@/lib/app-mode";

// In the iOS apps: opens the plans page in the phone's browser (lib/app-mode.js).
export default function WebPlansLink({ upgrade, label = "See plans on our website", className = "m-btn m-gap" }) {
  return (
    <a className={className} href={plansOnWeb(upgrade)} target="_blank" rel="noopener noreferrer">
      {label} <Icon name="arrow" size={18} />
    </a>
  );
}
