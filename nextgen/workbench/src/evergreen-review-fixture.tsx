import {createRoot} from "react-dom/client";
import {ReviewAgreementGate} from "./EvergreenReview";
import "./style.css";
const channel=new URLSearchParams(location.search).get("channel")==="beta"?"beta":"stable";
createRoot(document.getElementById("root")!).render(<ReviewAgreementGate channel={channel} required={true}><div data-testid="review-workspace">Synthetic workspace</div></ReviewAgreementGate>);
