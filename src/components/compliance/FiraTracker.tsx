import type { WorkspaceData } from "@/lib/types";
import { firaStatus } from "@/lib/compliance/fira";
import { isForeignClient } from "@/lib/compliance/gst";
import { clientName } from "@/lib/selectors";
import { Badge, Card, EmptyState } from "../ui";

/** FIRA and payment-realisation status for every issued export invoice. */
export function FiraTracker({ data, today }: { data: WorkspaceData; today: string }) {
  const clients = new Map(data.clients.map((c) => [c.id, c]));
  const rows = data.invoices.flatMap((inv) => {
    const client = clients.get(inv.clientId);
    if (!client || !isForeignClient(client) || inv.status === "draft" || inv.status === "void") return [];
    return [{ inv, status: firaStatus(inv, client, today) }];
  });

  return (
    <Card title="FIRA tracker">
      {rows.length === 0 ? (
        <EmptyState title="No export invoices yet" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">FIRA status of export invoices</caption>
            <thead className="text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="py-2">
                  Invoice
                </th>
                <th scope="col" className="py-2">
                  Client
                </th>
                <th scope="col" className="py-2">
                  Status
                </th>
                <th scope="col" className="py-2">
                  What to do
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ inv, status }) => (
                <tr key={inv.id} className="border-t border-line">
                  <td className="py-2 font-medium">{inv.number}</td>
                  <td className="py-2">{clientName(data, inv.clientId)}</td>
                  <td className="py-2">
                    <Badge tone={status.severity}>{status.state.replace("-", " ")}</Badge>
                  </td>
                  <td className="py-2 text-muted">
                    {status.state === "complete" ? `FIRA ${inv.firaNumber}` : status.message}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
