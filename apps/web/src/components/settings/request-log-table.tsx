"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Inbox, Search, ShieldAlert } from "@/components/ui/icons";
import { THREAT_LABELS, type LogFilter, type RequestLog } from "@pcshs/shared";
import { Loading, Spinner } from "@/components/spinner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateTime } from "@/lib/format";
import { fetchLogs } from "@/lib/logs-client";
import { currentPath, loginPagePath } from "@/lib/login-links";

const FILTERS: Array<{ value: LogFilter; label: string }> = [
  { value: "all", label: "ทั้งหมด" },
  { value: "errors", label: "ไม่สำเร็จ" },
  { value: "threats", label: "น่าสงสัย" },
];

function StatusBadge({ status }: { status: number }) {
  const variant =
    status >= 500 ? "destructive" : status >= 400 ? "warning" : "success";
  return (
    <Badge variant={variant} className="tabular-nums">
      {status}
    </Badge>
  );
}

type RequestLogTableProps = {
  /** ตัวกรองเริ่มต้น และซ่อนตัวเลือกตัวกรองเมื่อ locked (แท็บการโจมตีแสดงเฉพาะที่น่าสงสัย) */
  filter?: LogFilter;
  locked?: boolean;
};

/**
 * ตารางบันทึกการใช้งานของ API (GET /logs): ใหม่อยู่บน กรองได้ ค้นจากเส้นทางหรือ IP และโหลดเพิ่มทีละ 50 แถว
 * ข้อความในคอลัมน์ "รายละเอียด" มาจากผู้เรียก (อาจเป็นข้อความโจมตี) แสดงเป็นตัวอักษรธรรมดาเท่านั้น
 */
export function RequestLogTable({
  filter: initial_filter = "all",
  locked = false,
}: RequestLogTableProps) {
  const router = useRouter();
  const [filter, set_filter] = useState<LogFilter>(initial_filter);
  const [search, set_search] = useState("");
  const [q, set_q] = useState("");
  const [items, set_items] = useState<RequestLog[] | null>(null);
  const [next_before, set_next_before] = useState<number | null>(null);
  const [error, set_error] = useState<string | null>(null);
  const [loading_more, set_loading_more] = useState(false);

  const load = useCallback(
    async (before?: number) => {
      const result = await fetchLogs({
        filter,
        q,
        ...(before ? { before } : {}),
      });
      if (!result.ok && result.unauthenticated)
        return router.replace(loginPagePath(currentPath()));
      if (!result.ok)
        return set_error(
          result.problem?.detail ?? result.problem?.title ?? "โหลดบันทึกไม่สำเร็จ",
        );
      set_error(null);
      set_items((current) =>
        before && current
          ? [...current, ...result.data.items]
          : result.data.items,
      );
      set_next_before(result.data.next_before);
    },
    [filter, q, router],
  );

  useEffect(() => {
    set_items(null);
    void load();
  }, [load]);

  // ค้นหาหลังหยุดพิมพ์ครู่หนึ่ง
  useEffect(() => {
    const timer = window.setTimeout(() => set_q(search.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [search]);

  return (
    // grid-cols-1 (minmax(0,1fr)) + min-w-0: ไม่ให้ข้อความยาวในแถวดันความกว้างของทั้งบล็อกเกินจอ
    <div className="grid min-w-0 grid-cols-1 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {locked ? null : (
          <Tabs
            value={filter}
            onValueChange={(value) => set_filter(value as LogFilter)}
          >
            <TabsList aria-label="กรองบันทึก">
              {FILTERS.map((item) => (
                <TabsTrigger key={item.value} value={item.value}>
                  {item.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        )}
        <div className="relative w-full sm:ml-auto sm:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(event) => set_search(event.target.value)}
            placeholder="ค้นจากเส้นทางหรือ IP"
            aria-label="ค้นหาบันทึก"
            className="h-10 pl-9"
          />
        </div>
      </div>

      {error ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center">
          <CircleAlert className="size-6 text-destructive" aria-hidden="true" />
          <p className="text-sm text-destructive">{error}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void load()}
          >
            ลองใหม่
          </Button>
        </div>
      ) : !items ? (
        <Loading message="กำลังโหลดบันทึก" />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground">
            <Inbox className="size-6" aria-hidden="true" />
          </span>
          <p className="font-medium">
            {filter === "threats" ? "ไม่พบคำขอที่น่าสงสัย" : "ไม่มีบันทึกที่ตรงกับเงื่อนไข"}
          </p>
        </div>
      ) : (
        <>
          {/* จอโทรศัพท์: หนึ่งคำขอหนึ่งการ์ด (จัดเองเพราะต้องเน้นเส้นทางและผลลัพธ์ไว้บรรทัดแรก) */}
          <ul className="grid grid-cols-1 gap-2 sm:hidden">
            {items.map((item) => (
              <li key={item.id} className="grid min-w-0 grid-cols-1 gap-1 rounded-xl border bg-card p-3">
                <div className="flex items-center gap-2">
                  <span className="shrink-0 font-mono text-xs font-medium text-muted-foreground">
                    {item.method}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-mono text-xs">
                    {item.path}
                  </span>
                  <StatusBadge status={item.status} />
                </div>
                {item.threat ? (
                  <div className="flex items-center gap-1.5 text-xs text-destructive">
                    <ShieldAlert
                      className="size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="shrink-0 font-medium">
                      {THREAT_LABELS[item.threat]}
                    </span>
                    {item.detail ? (
                      <span className="truncate font-mono text-muted-foreground">
                        {item.detail}
                      </span>
                    ) : null}
                  </div>
                ) : null}
                <div className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                  <span className="tabular-nums">
                    {formatDateTime(item.created_at)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="max-w-40 truncate">
                    {item.user_name ?? "ไม่ได้เข้าสู่ระบบ"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono break-all">{item.ip}</span>
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden sm:block">
            <Table cards={false} className="min-w-[46rem]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>เวลา</TableHead>
                  <TableHead>คำขอ</TableHead>
                  <TableHead>ผล</TableHead>
                  <TableHead>ผู้ใช้</TableHead>
                  <TableHead>IP</TableHead>
                  <TableHead className="text-right">ใช้เวลา</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                      {formatDateTime(item.created_at)}
                    </TableCell>
                    <TableCell className="max-w-96">
                      <div className="flex items-center gap-2">
                        <span className="shrink-0 font-mono text-xs font-medium text-muted-foreground">
                          {item.method}
                        </span>
                        <span className="truncate font-mono text-xs">
                          {item.path}
                        </span>
                      </div>
                      {item.threat ? (
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-destructive">
                          <ShieldAlert
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="shrink-0 font-medium">
                            {THREAT_LABELS[item.threat]}
                          </span>
                          {item.detail ? (
                            <span className="truncate font-mono text-muted-foreground">
                              {item.detail}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={item.status} />
                    </TableCell>
                    <TableCell className="max-w-40 truncate">
                      {item.user_name ?? (
                        <span className="text-muted-foreground">
                          ไม่ได้เข้าสู่ระบบ
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {item.ip}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap text-muted-foreground tabular-nums">
                      {item.duration_ms} ms
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {next_before ? (
            <Button
              type="button"
              variant="outline"
              className="mx-auto"
              disabled={loading_more}
              onClick={async () => {
                set_loading_more(true);
                await load(next_before);
                set_loading_more(false);
              }}
            >
              {loading_more ? <Spinner /> : null}
              โหลดเพิ่ม
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}
