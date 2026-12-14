import { cloud } from "@/operations/server/session";
import Portal from "@/operations/portal";
import Preview from "./preview";
import "@/operations/operations.css";
export const dynamic = "force-dynamic";
export default function Page() {
  return cloud ? <Portal /> : <Preview />;
}
