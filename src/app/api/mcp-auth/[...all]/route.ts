import { getMcpAuth } from "@/lib/mcp/auth";

const handler = (request: Request) => getMcpAuth().handler(request);

export { handler as GET, handler as POST };
