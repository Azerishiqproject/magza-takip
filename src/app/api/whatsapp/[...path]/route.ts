import { handle } from "@/lib/whatsapp/proxy";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const route = (request: Request) => handle(request, process.env);

export { route as GET, route as POST, route as DELETE };
