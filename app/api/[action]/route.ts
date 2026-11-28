import { handle } from '../../../src/interface/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
async function route(request: Request, { params }: { params: Promise<{action: string}> }) {
  return handle(request,(await params).action);
}
export { route as GET, route as POST };
