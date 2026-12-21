import { getMcpAuth } from "@/lib/mcp/auth";

// Discovery documents live at the site root, outside the auth base path
export const GET = (request: Request) => getMcpAuth().handler(request);
