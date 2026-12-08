"use client";

import { useState } from "react";
import { toast } from "sonner";
import { IdCard, KeyRound, Lock, Plus, ShieldCheck, Sparkles, Trash2, UserPlus, UserRound, Users } from "lucide-react";

import { ConfirmDeleteButton } from "@/components/manager/ConfirmDeleteButton";
import {
  AddLineBar,
  EmptyState,
  FieldLabel,
  InitialsAvatar,
  LineNumber,
  ListToolbar,
  SectionTitle,
  tableHeadClass,
} from "@/components/manager/kit";
import { DetailBlock } from "@/components/manager/report/CreditMedicine";
import { addButtonClass, FormDialog, Headline, RecordHover, RecordSheet } from "@/components/manager/report/RecordDetail";
import { paginateItems, TablePagination } from "@/components/manager/TablePagination";
import { workspaceInnerPanelClass, workspacePanelClass } from "@/components/manager/workspace";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createSalesAgents, type UserData } from "@/lib/actions";
import { cn } from "@/lib/utils";

type AgentLine = {
  id: string;
  full_name: string;
  password: string;
  confirm_password: string;
};

const LINE_TINTS = ["violet", "cyan", "pink", "emerald", "amber", "sky"] as const;
const PAGE_SIZE = 10;

// The username moves under the name on narrow screens.
const AGENT_COLUMNS = [
  ["Sales agent", ""],
  ["Username", "hidden sm:table-cell w-[34%]"],
  ["Actions", "w-[5.5rem] text-right"],
] as const;

const newLineId = () => Math.random().toString(36).slice(2, 9);
const emptyLine = (): AgentLine => ({
  id: newLineId(),
  full_name: "",
  password: "",
  confirm_password: "",
});

export function CredentialManagementSection({
  pharmacists,
  loading,
  onDeleteUser,
  onRefresh,
}: {
  pharmacists: UserData[];
  loading: boolean;
  onDeleteUser: (id: string) => void | Promise<void>;
  onRefresh: () => void | Promise<void>;
}) {
  const [lines, setLines] = useState<AgentLine[]>(() => [emptyLine()]);
  // One username for the whole team: typed on a single "source" line, mirrored (locked) on the rest.
  const [batchUsername, setBatchUsername] = useState("");
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [detail, setDetail] = useState<UserData | null>(null);

  // Once any agent exists, the team's username is saved and reused for new agents.
  const savedUsername = pharmacists[0]?.username ?? "";
  const shownUsername = savedUsername || batchUsername;
  const sourceIndex = lines.findIndex((l) => l.id === sourceId);

  const updateLine = (id: string, patch: Partial<AgentLine>) =>
    setLines((prev) => prev.map((line) => (line.id === id ? { ...line, ...patch } : line)));

  const usernameEditable = (line: AgentLine) => !savedUsername && (!sourceId || sourceId === line.id);

  const changeUsername = (line: AgentLine, value: string) => {
    setBatchUsername(value);
    setSourceId(value ? line.id : null);
  };

  const removeLine = (id: string) =>
    setLines((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((l) => l.id !== id);
      if (id === sourceId) setSourceId(batchUsername ? next[0].id : null);
      return next;
    });

  const passwordProblem = (line: AgentLine, index: number) =>
    line.password && lines.some((other, i) => i !== index && other.password === line.password)
      ? "Another agent in this batch uses the same password"
      : null;

  const saveAgents = async () => {
    const username = shownUsername.trim();
    if (!username) return toast.error("Enter the username your sales team will use to sign in");
    if (/\s/.test(username)) return toast.error("Username cannot contain spaces");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const prefix = `Agent #${i + 1}`;
      if (!line.full_name.trim()) return toast.error(`${prefix}: Enter the full name`);
      if (line.password.length < 4) return toast.error(`${prefix}: Password must be at least 4 characters`);
      if (line.password !== line.confirm_password) return toast.error(`${prefix}: Passwords do not match`);
      const problem = passwordProblem(line, i);
      if (problem) return toast.error(`${prefix}: ${problem}`);
    }
    const result = await createSalesAgents(
      username,
      lines.map((line) => ({ full_name: line.full_name.trim(), password: line.password })),
      setSaving,
    );
    if (result) {
      setLines([emptyLine()]);
      setBatchUsername("");
      setSourceId(null);
      setAdding(false);
      await onRefresh();
    }
  };

  const filtered = pharmacists.filter((user) =>
    `${user.full_name ?? ""} ${user.username}`.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const { items: pagedAgents, safePage, totalCount } = paginateItems(filtered, page, PAGE_SIZE);

  return (
    <div className="flex flex-col gap-6">
      <Card className={cn(workspacePanelClass, "overflow-hidden p-0")}>
        <CardContent className="space-y-5 p-5 sm:p-6">
          <SectionTitle
            icon={Users}
            tint="cyan"
            title="Sales agents"
            subtitle={`Showing ${filtered.length} of ${pharmacists.length} · accounts in this pharmacy`}
            right={
              <Button type="button" className={addButtonClass} onClick={() => setAdding(true)}>
                <Plus className="size-4" />
                Add sales agent
              </Button>
            }
          />
          <ListToolbar search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }} searchPlaceholder="Search name or username…" />
          <div className={cn(workspaceInnerPanelClass, "overflow-hidden")}>
            <Table className="table-fixed">
              <TableHeader>
                <TableRow className="border-white/10 hover:bg-transparent">
                  {AGENT_COLUMNS.map(([label, width]) => (
                    <TableHead key={label} className={cn(tableHeadClass, "truncate px-2.5 tracking-wider", width)}>
                      {label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedAgents.length ? (
                  pagedAgents.map((user) => (
                    <TableRow key={user.id} className="border-white/8">
                      <TableCell className="px-2.5 py-2.5">
                        <RecordHover
                          lead={<InitialsAvatar name={user.full_name || user.username} className="size-10" />}
                          title={user.full_name || "No full name yet"}
                          subtitle="Sales agent"
                          tiles={[
                            ["Username", `@${user.username}`, "text-cyan-300"],
                            ["Role", "Sales agent", "text-emerald-300"],
                          ]}
                          onOpen={() => setDetail(user)}
                        />
                        <p className="mt-1 truncate font-mono text-xs font-semibold text-cyan-300 sm:hidden">@{user.username}</p>
                      </TableCell>
                      <TableCell className="hidden px-2.5 py-2.5 sm:table-cell">
                        <p className="truncate font-mono text-sm font-semibold text-cyan-300">@{user.username}</p>
                      </TableCell>
                      <TableCell className="px-1.5 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <ConfirmDeleteButton
                            title="Delete sales agent?"
                            description={`Delete ${user.full_name || user.username}. Their past sales stay in the reports under their name.`}
                            onConfirm={() => onDeleteUser(user.id)}
                            iconOnly
                            ariaLabel={`Delete ${user.full_name || user.username}`}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={AGENT_COLUMNS.length} className="whitespace-normal p-4">
                      <EmptyState
                        icon={Users}
                        tint="cyan"
                        title={pharmacists.length ? "No agents match" : "No sales agents yet"}
                        description={pharmacists.length ? "Try a different search." : "Use Add sales agent to create the first one."}
                      />
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          {totalCount > 0 ? (
            <TablePagination page={safePage} pageSize={PAGE_SIZE} totalCount={totalCount} onPageChange={setPage} itemLabel="agents" />
          ) : null}
        </CardContent>
      </Card>

      <FormDialog
        open={adding}
        onOpenChange={setAdding}
        icon={UserPlus}
        tint="violet"
        title="Add sales agent"
        description="Add one or several. One shared username; each agent keeps their own password."
        footer={
          <>
            <p className="text-sm font-semibold text-sky-200">Each agent needs a password no other sales agent uses.</p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" disabled={saving} onClick={() => setAdding(false)}>
                Close
              </Button>
              <Button type="button" disabled={saving || loading} onClick={() => void saveAgents()}>
                <Sparkles className="mr-1.5 h-4 w-4" />
                {saving ? "Creating…" : `Create ${lines.length > 1 ? `${lines.length} sales agents` : "sales agent"}`}
              </Button>
            </div>
          </>
        }
      >
          {savedUsername ? (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-cyan-300/35 bg-cyan-400/10 px-4 py-3">
              <span className="tint-icon tint-cyan flex size-9 items-center justify-center rounded-xl">
                <Lock className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white">
                  Sales username: <span className="font-mono text-cyan-100">@{savedUsername}</span>
                </p>
                <p className="text-xs text-sky-200">
                  Every agent signs in with this username.
                </p>
              </div>
            </div>
          ) : null}

          <div className="space-y-4">
            {lines.map((line, index) => {
              const editable = usernameEditable(line);
              const pwProblem = passwordProblem(line, index);
              return (
                <div
                  key={line.id}
                  className={cn("space-y-4 rounded-2xl border border-t-4 border-[rgb(var(--tint)/0.65)] bg-[var(--base-main)] p-4 sm:p-5", `tint-${LINE_TINTS[index % LINE_TINTS.length]}`)}
                >
                  <div className="flex items-center justify-between">
                    <p className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.16em] text-white/85">
                      <LineNumber index={index} />
                      Sales agent
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-white/60 hover:bg-rose-500/20 hover:text-rose-200"
                      disabled={lines.length === 1}
                      aria-label={`Remove agent ${index + 1}`}
                      onClick={() => removeLine(line.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <div>
                      <FieldLabel icon={IdCard} tone="violet">Full name</FieldLabel>
                      <div className="relative">
                        <IdCard className="pointer-events-none absolute left-3.5 top-1/2 z-10 size-4 -translate-y-1/2 text-violet-300" />
                        <Input
                          value={line.full_name}
                          onChange={(e) => updateLine(line.id, { full_name: e.target.value })}
                          placeholder="e.g. Hana Tesfaye"
                          className="h-11 pl-10"
                        />
                      </div>
                    </div>
                    <div>
                      <FieldLabel icon={editable ? UserRound : Lock} tone="cyan">Username (shared)</FieldLabel>
                      <div className="relative">
                        {editable ? (
                          <UserRound className="pointer-events-none absolute left-3.5 top-1/2 z-10 size-4 -translate-y-1/2 text-cyan-300" />
                        ) : (
                          <Lock className="pointer-events-none absolute left-3.5 top-1/2 z-10 size-4 -translate-y-1/2 text-white/45" />
                        )}
                        <Input
                          value={shownUsername}
                          onChange={(e) => changeUsername(line, e.target.value)}
                          disabled={!editable}
                          placeholder={editable ? "e.g. selam.sales" : ""}
                          autoComplete="off"
                          className={cn("h-11 pl-10", !editable && "cursor-not-allowed opacity-70")}
                        />
                      </div>
                      {!editable ? (
                        <p className="mt-1 text-xs text-sky-200">
                          {savedUsername ? "Saved for the whole team" : `Set on agent #${sourceIndex + 1}. Edit it there.`}
                        </p>
                      ) : null}
                    </div>
                    <div>
                      <FieldLabel icon={KeyRound} tone="pink">Password</FieldLabel>
                      <div className="relative">
                        <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 z-10 size-4 -translate-y-1/2 text-pink-300" />
                        <Input
                          type="password"
                          value={line.password}
                          onChange={(e) => updateLine(line.id, { password: e.target.value })}
                          placeholder="At least 4 characters"
                          autoComplete="new-password"
                          className={cn("h-11 pl-10", pwProblem && "border-rose-400/70")}
                        />
                      </div>
                      {pwProblem ? <p className="mt-1 text-xs font-bold text-rose-300">Same password as another agent</p> : null}
                    </div>
                    <div>
                      <FieldLabel icon={ShieldCheck} tone="emerald">Confirm password</FieldLabel>
                      <div className="relative">
                        <ShieldCheck className="pointer-events-none absolute left-3.5 top-1/2 z-10 size-4 -translate-y-1/2 text-emerald-300" />
                        <Input
                          type="password"
                          value={line.confirm_password}
                          onChange={(e) => updateLine(line.id, { confirm_password: e.target.value })}
                          placeholder="Repeat password"
                          autoComplete="new-password"
                          className={cn(
                            "h-11 pl-10",
                            line.confirm_password && line.confirm_password !== line.password && "border-rose-400/70",
                          )}
                        />
                      </div>
                      {line.confirm_password && line.confirm_password !== line.password ? (
                        <p className="mt-1 text-xs font-bold text-rose-300">Passwords do not match</p>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <AddLineBar label="Add another sales agent" onClick={() => setLines((prev) => [...prev, emptyLine()])} />
      </FormDialog>

      <RecordSheet
        record={detail}
        onClose={() => setDetail(null)}
        view={(user) => ({
          lead: <InitialsAvatar name={user.full_name || user.username} className="size-14 text-lg" />,
          title: user.full_name || "No full name yet",
          subtitle: "Sales agent",
          body: (
            <>
              <Headline label="Signs in with" value={`@${user.username}`} color="text-cyan-300" border="border-cyan-400/60" />
              <DetailBlock
                title="Account"
                icon={IdCard}
                tone="bg-violet-600"
                rows={[
                  ["Full name", user.full_name || "—"],
                  ["Role", "Sales agent", "text-emerald-300"],
                  ["Pharmacy", user.pharmacy_name || "—"],
                ]}
              />
              <DetailBlock title="Sign-in" icon={KeyRound} tone="bg-sky-600">
                <p className="p-4 text-sm leading-6 text-sky-200">
                  The username is shared by every sales agent. This agent has their own password, which is stored securely and cannot
                  be shown.
                </p>
              </DetailBlock>
            </>
          ),
        })}
      />
    </div>
  );
}
