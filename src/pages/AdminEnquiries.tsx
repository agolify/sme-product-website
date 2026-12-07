import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiClient, type EnquiryRecord, type EnquiryStatus, type TeamMember } from "@/lib/api";
import { Link } from "react-router-dom";

type StatusFilter = EnquiryStatus | "all";
type DueFilter = "all" | "overdue" | "upcoming";
const statusLabels: Record<EnquiryStatus, string> = { new: "New", contacted: "Contacted", quoted: "Quoted", closed: "Closed" };

const dateForInput = (value?: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
};

const dateLabel = (value?: string | null) => value ? new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "Not scheduled";

export default function AdminEnquiries() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [dueFilter, setDueFilter] = useState<DueFilter>("all");
  const [assignedFilter, setAssignedFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<EnquiryRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [selected, setSelected] = useState<EnquiryRecord | null>(null);
  const [status, setStatus] = useState<EnquiryStatus>("new");
  const [assignee, setAssignee] = useState("unassigned");
  const [followUpAt, setFollowUpAt] = useState("");
  const [note, setNote] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadList = useCallback(async () => {
    setLoadingList(true);
    try {
      const response = await apiClient.getManagedEnquiries({
        status: statusFilter === "all" ? undefined : statusFilter,
        due: dueFilter === "all" ? undefined : dueFilter,
        assignedTo: assignedFilter === "all" ? undefined : assignedFilter,
        page,
        limit: 25,
      });
      setItems(response.items);
      setTotal(response.pagination.total);
      setPages(response.pagination.pages);
      setError("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Enquiries could not be loaded.");
    } finally {
      setLoadingList(false);
    }
  }, [assignedFilter, dueFilter, page, statusFilter]);

  useEffect(() => { void loadList(); }, [loadList]);
  useEffect(() => {
    apiClient.getManagedUsers().then(setTeam).catch((requestError) => {
      setError(requestError instanceof Error ? requestError.message : "Team members could not be loaded.");
    });
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    if (!id) return;
    setLoadingDetail(true);
    setError("");
    try {
      const enquiry = await apiClient.getManagedEnquiry(id);
      setSelected(enquiry);
      setStatus(enquiry.status);
      setAssignee(enquiry.assignedTo?._id || "unassigned");
      setFollowUpAt(dateForInput(enquiry.followUpAt));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Enquiry details could not be loaded.");
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => { if (selectedId) void loadDetail(selectedId); }, [loadDetail, selectedId]);

  const applyFilters = (update: () => void) => {
    setPage(1);
    setSelectedId("");
    setSelected(null);
    setNotice("");
    update();
  };

  const saveWorkflow = async () => {
    if (!selected) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiClient.updateEnquiry(selected._id, {
        status,
        assignedTo: assignee === "unassigned" ? null : assignee,
        followUpAt: followUpAt ? new Date(followUpAt).toISOString() : null,
      });
      await loadDetail(selected._id);
      setNotice("Enquiry workflow saved.");
      await loadList();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Enquiry workflow could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const addNote = async () => {
    if (!selected || !note.trim()) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiClient.addEnquiryNote(selected._id, note.trim());
      setNote("");
      await loadDetail(selected._id);
      setNotice("Internal note added.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Note could not be added.");
    } finally {
      setSaving(false);
    }
  };

  const retryNotification = async () => {
    if (!selected) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await apiClient.retryEnquiryNotification(selected._id);
      setNotice(result.message);
      await loadDetail(selected._id);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Notification could not be retried.");
    } finally {
      setSaving(false);
    }
  };

  return <section aria-labelledby="admin-enquiries-heading" className="space-y-5">
    <div><h2 id="admin-enquiries-heading" className="text-2xl font-bold">Customer enquiries</h2><p className="mt-1 text-sm text-muted-foreground">{total} enquiries. Set an owner and internal follow-up date to keep the team aligned.</p></div>
    <div className="grid gap-5 xl:grid-cols-[minmax(290px,0.85fr)_minmax(0,1.5fr)]">
      <Card><CardContent className="space-y-4 p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
          <label className="text-sm font-medium">Status<Select value={statusFilter} onValueChange={(value) => applyFilters(() => setStatusFilter(value as StatusFilter))}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{Object.entries(statusLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></label>
          <label className="text-sm font-medium">Follow-up<Select value={dueFilter} onValueChange={(value) => applyFilters(() => setDueFilter(value as DueFilter))}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Any date</SelectItem><SelectItem value="overdue">Overdue</SelectItem><SelectItem value="upcoming">Upcoming</SelectItem></SelectContent></Select></label>
          <label className="text-sm font-medium">Assigned to<Select value={assignedFilter} onValueChange={(value) => applyFilters(() => setAssignedFilter(value))}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Anyone</SelectItem><SelectItem value="unassigned">Unassigned</SelectItem>{team.map((member) => <SelectItem key={member._id} value={member._id}>{member.name}</SelectItem>)}</SelectContent></Select></label>
        </div>
        {loadingList ? <p role="status" className="py-8 text-center text-sm text-muted-foreground">Loading enquiries…</p> : error && !items.length ? <div className="py-8 text-center"><p role="alert" className="text-sm text-destructive">{error}</p><Button variant="outline" className="mt-3" onClick={() => void loadList()}>Retry</Button></div> : items.length ? <div className="divide-y divide-border rounded-md border border-border">
          {items.map((item) => <button key={item._id} type="button" onClick={() => { setSelectedId(item._id); setNotice(""); }} aria-current={selectedId === item._id ? "true" : undefined} className={"w-full p-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " + (selectedId === item._id ? "bg-primary/5" : "")}>
            <span className="flex items-start justify-between gap-2"><span className="font-semibold">{item.name}</span><span className="rounded-full border px-2 py-0.5 text-xs">{statusLabels[item.status]}</span></span>
            <span className="mt-1 block truncate text-sm text-muted-foreground">{item.subject || (item.source === "cart" ? "Product enquiry" : item.message)}</span>
            <span className="mt-2 flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground"><span>{item.items?.length ? item.items.length + " product(s)" : "Contact enquiry"} · {item.assignedTo?.name || "Unassigned"}</span><time dateTime={item.createdAt}>{dateLabel(item.createdAt)}</time></span>
            {item.followUpAt && <span className="mt-1 block text-xs text-primary">Follow up: {dateLabel(item.followUpAt)}</span>}
          </button>)}
        </div> : <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">No enquiries match these filters.</p>}
        {pages > 1 && <div className="flex items-center justify-between gap-3"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button><span className="text-xs text-muted-foreground">Page {page} of {pages}</span><Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((value) => Math.min(pages, value + 1))}>Next</Button></div>}
      </CardContent></Card>

      <Card><CardContent className="p-4 sm:p-5">
        {loadingDetail ? <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading enquiry…</p> : !selected ? <p className="py-10 text-center text-sm text-muted-foreground">Select an enquiry to see its details and update the follow-up.</p> : <div className="space-y-5">
          <div className="border-b border-border pb-4">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs uppercase tracking-wide text-muted-foreground">{selected.source} enquiry · {dateLabel(selected.createdAt)}</p><h3 className="mt-1 text-xl font-bold">{selected.name}</h3></div><span className="rounded-full border px-3 py-1 text-sm">{statusLabels[selected.status]}</span></div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">{selected.email && <a className="text-primary hover:underline" href={"mailto:" + selected.email}>{selected.email}</a>}{selected.phone && <a className="text-primary hover:underline" href={"tel:" + selected.phone}>{selected.phone}</a>}</div>
            {selected.subject && <p className="mt-3 font-medium">{selected.subject}</p>}
            {selected.message && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{selected.message}</p>}
          </div>
          {selected.items?.length > 0 && <section aria-labelledby="enquiry-products-heading"><h4 id="enquiry-products-heading" className="mb-2 font-semibold">Products requested</h4><ul className="space-y-2">{selected.items.map((item, index) => <li key={(item.productId || "missing") + "-" + index} className="flex flex-wrap justify-between gap-2 rounded-md border border-border p-3 text-sm"><span>{item.productId && item.slug ? <Link className="font-medium hover:text-primary hover:underline" to={"/product/" + item.slug}>{item.title}</Link> : <span className="font-medium">{item.title}</span>} <span className="text-muted-foreground">× {item.quantity}</span></span><span>{item.priceDisplay || "Price to confirm"}</span></li>)}</ul></section>}

          <section className="space-y-3 rounded-md bg-muted/40 p-4" aria-labelledby="enquiry-workflow-heading">
            <h4 id="enquiry-workflow-heading" className="font-semibold">Follow-up workflow</h4>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-sm font-medium">Status<Select value={status} onValueChange={(value) => setStatus(value as EnquiryStatus)}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(statusLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></label>
              <label className="text-sm font-medium">Owner<Select value={assignee} onValueChange={setAssignee}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="unassigned">Unassigned</SelectItem>{team.map((member) => <SelectItem key={member._id} value={member._id}>{member.name} · {member.role}</SelectItem>)}</SelectContent></Select></label>
              <label className="text-sm font-medium">Internal reminder<input aria-label="Internal follow-up date" type="datetime-local" value={followUpAt} onChange={(event) => setFollowUpAt(event.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></label>
            </div>
            {selected.followUpAt && <p className="text-xs text-muted-foreground">Currently scheduled: {dateLabel(selected.followUpAt)}. Reminders appear in this inbox; no customer message is sent automatically.</p>}
            {selected.status === "closed" && <p className="text-xs text-muted-foreground">Closed enquiries are automatically removed after 90 days.</p>}
            <Button disabled={saving} onClick={() => void saveWorkflow()}>{saving ? "Saving…" : "Save follow-up"}</Button>
          </section>

          <section className="space-y-3" aria-labelledby="enquiry-notes-heading"><h4 id="enquiry-notes-heading" className="font-semibold">Internal notes and activity</h4>
            <Textarea aria-label="Internal note" rows={3} maxLength={2000} placeholder="Add a private note for the Dawa team" value={note} onChange={(event) => setNote(event.target.value)} />
            <Button variant="outline" disabled={saving || !note.trim()} onClick={() => void addNote()}>Add internal note</Button>
            <ol className="max-h-72 space-y-3 overflow-y-auto border-l border-border pl-4">{[...(selected.activities || [])].slice().reverse().map((activity, index) => <li key={activity.createdAt + "-" + index} className="relative text-sm before:absolute before:-left-[21px] before:top-1.5 before:h-2 before:w-2 before:rounded-full before:bg-primary"><p className="whitespace-pre-wrap">{activity.detail}</p><p className="mt-1 text-xs text-muted-foreground">{activity.actor?.name ? activity.actor.name + " · " : ""}{dateLabel(activity.createdAt)}</p></li>)}</ol>
          </section>

          {selected.notificationStatus !== "sent" && <section className="rounded-md border border-amber-500/40 bg-amber-500/5 p-3"><p className="text-sm font-medium">Internal email notification: {selected.notificationStatus}</p>{selected.notificationError && <p className="mt-1 text-xs text-muted-foreground">{selected.notificationError}</p>}<Button variant="outline" size="sm" className="mt-2" disabled={saving} onClick={() => void retryNotification()}>Retry notification</Button></section>}
        </div>}
        {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="mt-4 text-sm text-primary">{notice}</p>}
      </CardContent></Card>
    </div>
  </section>;
}
