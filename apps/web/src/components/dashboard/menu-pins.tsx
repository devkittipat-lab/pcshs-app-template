"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { MAX_MENU_PINS, toggleMenuPin } from "@pcshs/shared";
import { alert } from "@/lib/alert";
import { currentPath, loginPagePath } from "@/lib/login-links";
import { fetchMenuPins, saveMenuPins } from "@/lib/menu-client";
import { useMenuLinks, type MenuLink } from "./menu-links";

type MenuPinsContextValue = {
  /** ทางลัดที่แสดงได้ (ตรงกับเมนูที่ผู้ใช้เห็นตอนนี้) ตามลำดับที่ปักหมุด */
  pinned: ReadonlyArray<MenuLink>;
  /** เมนูที่ปักหมุดได้ทั้งหมด (path → เมนู) ใช้ดูว่าหน้านั้นมีดาวไหม */
  links: ReadonlyMap<string, MenuLink>;
  isPinned: (href: string) => boolean;
  /** ทางลัดครบ MAX_MENU_PINS แล้ว เพิ่มไม่ได้จนกว่าจะเอาออก */
  full: boolean;
  /** ยังโหลดทางลัดไม่เสร็จ (ดาวกดไม่ได้ชั่วคราว) */
  loading: boolean;
  /** สลับสถานะปักหมุด แสดงผลทันที ถ้าบันทึกไม่สำเร็จคืนค่าเดิมและแจ้งผู้ใช้ */
  toggle: (href: string) => void;
};

const MenuPinsContext = createContext<MenuPinsContextValue | null>(null);

const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((item, index) => item === b[index]);

/**
 * ทางลัดของเมนู (ดาว) ที่เดียวทั้งหน้า: แถบข้าง กล่อง "เมนูทั้งหมด" และหัวหน้าใช้ตัวเดียวกัน (ตรงกับเว็บหลัก)
 * โหลดครั้งเดียวหลังเข้าสู่ระบบ (GET /menu/pins) โหลดไม่สำเร็จ = ถือว่าไม่มีทางลัด เมนูยังใช้ได้ปกติ ไม่แจ้งผู้ใช้
 * กดดาวแล้วหน้าจอเปลี่ยนทันที ส่งทั้งรายการไปเก็บ (PUT) ทีละคำขอตามลำดับ ล้ม = คืนค่าที่เซิร์ฟเวอร์เก็บล่าสุดและแจ้งผู้ใช้
 * path ที่ไม่ตรงกับเมนูที่เห็นอยู่ (สิทธิ์ถูกถอน เมนูถูกลบ) ไม่แสดงและไม่ถูกลบเอง แต่ถูกตัดก่อนเมื่อต้องเพิ่มเมนูใหม่แล้วเกินเพดาน
 * ต้องอยู่ใต้ SystemProvider ส่วนการเก็บอยู่ที่ API เท่านั้น (ไม่เก็บในเครื่อง)
 */
export function MenuPinsProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const links = useMenuLinks();
  const [hrefs, set_hrefs] = useState<string[]>([]);
  const [loading, set_loading] = useState(true);
  const hrefs_ref = useRef<string[]>([]);
  const confirmed_ref = useRef<string[]>([]);
  const flushing_ref = useRef(false);
  const links_ref = useRef(links);
  links_ref.current = links;

  useEffect(() => {
    let cancelled = false;
    void fetchMenuPins().then((result) => {
      if (cancelled) return;
      if (result.ok) {
        hrefs_ref.current = result.data.pinned;
        confirmed_ref.current = result.data.pinned;
        set_hrefs(result.data.pinned);
      } else if (result.unauthenticated) {
        router.replace(loginPagePath(currentPath()));
      }
      set_loading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  /** ส่งค่าล่าสุดไปเก็บทีละคำขอ (กดดาวติดกันเร็วๆ ไม่ตอบสลับลำดับ) */
  const flush = useCallback(async () => {
    if (flushing_ref.current) return;
    flushing_ref.current = true;
    while (!same(hrefs_ref.current, confirmed_ref.current)) {
      const sent = hrefs_ref.current;
      const result = await saveMenuPins(sent);
      if (result.ok) {
        confirmed_ref.current = result.data.pinned;
        if (same(hrefs_ref.current, sent)) {
          hrefs_ref.current = result.data.pinned;
          set_hrefs(result.data.pinned);
        }
        continue;
      }
      hrefs_ref.current = confirmed_ref.current;
      set_hrefs(confirmed_ref.current);
      if (result.unauthenticated) router.replace(loginPagePath(currentPath()));
      else alert.error("บันทึกทางลัดไม่สำเร็จ", "ลองใหม่อีกครั้ง");
      break;
    }
    flushing_ref.current = false;
  }, [router]);

  const toggle = useCallback(
    (href: string) => {
      const current = hrefs_ref.current;
      let base = current;
      if (!current.includes(href)) {
        base = [...current];
        // เต็มเพดานเพราะมีหมุดที่มองไม่เห็นค้างอยู่: ตัดหมุดนั้นก่อน ไม่ให้ผู้ใช้ติดโดยไม่รู้สาเหตุ
        while (base.length >= MAX_MENU_PINS) {
          const stale = base.findIndex((item) => !links_ref.current.has(item));
          if (stale < 0) break;
          base.splice(stale, 1);
        }
      }
      const next = toggleMenuPin(base, href);
      if (!next) return void alert.info(`ทางลัดครบ ${MAX_MENU_PINS} เมนูแล้ว`, "เอาเมนูเดิมออกก่อนจึงจะเพิ่มได้");
      hrefs_ref.current = next;
      set_hrefs(next);
      void flush();
    },
    [flush],
  );

  const value = useMemo<MenuPinsContextValue>(() => {
    const pinned = hrefs.flatMap((href) => links.get(href) ?? []);
    return { pinned, links, isPinned: (href) => hrefs.includes(href), full: pinned.length >= MAX_MENU_PINS, loading, toggle };
  }, [hrefs, links, loading, toggle]);

  return <MenuPinsContext value={value}>{children}</MenuPinsContext>;
}

/** ทางลัดของเมนู ใช้ได้เฉพาะใต้ MenuPinsProvider */
export function useMenuPins(): MenuPinsContextValue {
  const value = useContext(MenuPinsContext);
  if (!value) throw new Error("useMenuPins ต้องใช้ภายใต้ MenuPinsProvider");
  return value;
}

/** แบบไม่บังคับ: null เมื่ออยู่นอก MenuPinsProvider (ชิ้นส่วนกลางอย่าง PageHeader อาจถูกใช้นอกหน้าระบบงาน) */
export function useMenuPinsOptional(): MenuPinsContextValue | null {
  return useContext(MenuPinsContext);
}
