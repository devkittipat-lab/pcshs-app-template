/**
 * ไอคอนทั้งหมดของระบบ มาจาก Solar Icons (@solar-icons/react) แบบเดียวกับเว็บหลัก PCSHS Data Center
 *   ทุกไฟล์ import ไอคอนจากที่นี่เท่านั้น ห้าม import จาก @solar-icons/react หรือ lucide-react ตรงๆ จะได้เปลี่ยนชุดไอคอนได้ในที่เดียว
 *   ชื่อที่ export เป็นชื่อแบบ lucide-react (ตรงกับเว็บหลัก) ชื่อจริงของ Solar อยู่ในบรรทัด import
 *   เพิ่มไอคอนใหม่: เลือกจาก https://solar-icons.dev/icons แล้ว import แบบรายตัว "@solar-icons/react/linear/<ชื่อ>" (เร็วกว่า import ทั้งชุด)
 *   ไอคอนเมนูด้านข้าง (dashboard/systems.ts) และไอคอนที่ส่งให้ PageHeader (icon=) ให้ห่อด้วย withActive (ปกติ Linear เมื่อเลือกอยู่ Bold Duotone)
 *   คัดลอกหน้าจากเว็บหลักมาใช้: ถ้าชื่อไอคอนที่ import ยังไม่มีที่นี่ ให้คัดบรรทัด import และ export ของตัวนั้นจาก components/ui/icons.tsx ของเว็บหลัก
 *
 * ลิขสิทธิ์: ภาพไอคอน Solar โดย 480 Design ใช้ภายใต้ CC BY 4.0 (ต้องให้เครดิต) โค้ด @solar-icons/react ใช้ MIT
 *
 * ขนาด: ไม่ส่ง size ไอคอนกว้างเท่า 1em ของ --solar-size (24px) ตั้งด้วย class size-* ได้ ปุ่มของชุด UI ตั้ง size-4 ให้อัตโนมัติ
 */
import type { Icon } from "@solar-icons/react/lib/types";
import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { PulseIcon as PulseLinear } from "@solar-icons/react/linear/pulse";
import { PulseIcon as PulseBoldDuotone } from "@solar-icons/react/bold-duotone/pulse";
import { BellIcon as BellLinear } from "@solar-icons/react/linear/bell";
import { BellOffIcon as BellOffLinear } from "@solar-icons/react/linear/bell-off";
import { BuildingsIcon as BuildingsLinear } from "@solar-icons/react/linear/buildings";
import { BuildingsIcon as BuildingsBoldDuotone } from "@solar-icons/react/bold-duotone/buildings";
import { CalendarIcon as CalendarLinear } from "@solar-icons/react/linear/calendar";
import { CalendarIcon as CalendarBoldDuotone } from "@solar-icons/react/bold-duotone/calendar";
import { CheckIcon as CheckLinear } from "@solar-icons/react/linear/check";
import { AltArrowDownIcon as AltArrowDownLinear } from "@solar-icons/react/linear/alt-arrow-down";
import { AltArrowLeftIcon as AltArrowLeftLinear } from "@solar-icons/react/linear/alt-arrow-left";
import { AltArrowRightIcon as AltArrowRightLinear } from "@solar-icons/react/linear/alt-arrow-right";
import { AltArrowUpIcon as AltArrowUpLinear } from "@solar-icons/react/linear/alt-arrow-up";
import { ChevronsUpDownIcon as ChevronsUpDownLinear } from "@solar-icons/react/linear/chevrons-up-down";
import { DangerCircleIcon as DangerCircleLinear } from "@solar-icons/react/linear/danger-circle";
import { CheckCircleIcon as CheckCircleLinear } from "@solar-icons/react/linear/check-circle";
import { ClockCircleIcon as ClockCircleLinear } from "@solar-icons/react/linear/clock-circle";
import { CrownIcon as CrownLinear } from "@solar-icons/react/linear/crown";
import { DatabaseIcon as DatabaseLinear } from "@solar-icons/react/linear/database";
import { SquareArrowRightUpIcon as SquareArrowRightUpLinear } from "@solar-icons/react/linear/square-arrow-right-up";
import { GitCommitIcon as GitCommitLinear } from "@solar-icons/react/linear/git-commit";
import { GlobalIcon as GlobalLinear } from "@solar-icons/react/linear/global";
import { HistoryIcon as HistoryLinear } from "@solar-icons/react/linear/history";
import { Home2Icon as Home2Linear } from "@solar-icons/react/linear/home-2";
import { Home2Icon as Home2BoldDuotone } from "@solar-icons/react/bold-duotone/home-2";
import { InboxIcon as InboxLinear } from "@solar-icons/react/linear/inbox";
import { InfoCircleIcon as InfoCircleLinear } from "@solar-icons/react/linear/info-circle";
import { InfoCircleIcon as InfoCircleBoldDuotone } from "@solar-icons/react/bold-duotone/info-circle";
import { KeyIcon as KeyLinear } from "@solar-icons/react/linear/key";
import { KeyIcon as KeyBoldDuotone } from "@solar-icons/react/bold-duotone/key";
import { WidgetIcon as WidgetLinear } from "@solar-icons/react/linear/widget";
import { WidgetIcon as WidgetBoldDuotone } from "@solar-icons/react/bold-duotone/widget";
import { HelpIcon as HelpLinear } from "@solar-icons/react/linear/help";
import { LinkMinimalistic2Icon as LinkMinimalistic2Linear } from "@solar-icons/react/linear/link-minimalistic-2";
import { ChecklistMinimalisticIcon as ChecklistMinimalisticLinear } from "@solar-icons/react/linear/checklist-minimalistic";
import { ChecklistMinimalisticIcon as ChecklistMinimalisticBoldDuotone } from "@solar-icons/react/bold-duotone/checklist-minimalistic";
import { LockKeyholeMinimalisticIcon as LockKeyholeMinimalisticLinear } from "@solar-icons/react/linear/lock-keyhole-minimalistic";
import { Login2Icon as Login2Linear } from "@solar-icons/react/linear/login-2";
import { Logout2Icon as Logout2Linear } from "@solar-icons/react/linear/logout-2";
import { LetterIcon as LetterLinear } from "@solar-icons/react/linear/letter";
import { LetterIcon as LetterBoldDuotone } from "@solar-icons/react/bold-duotone/letter";
import { ChatRoundIcon as ChatRoundLinear } from "@solar-icons/react/linear/chat-round";
import { MenuDotsIcon as MenuDotsLinear } from "@solar-icons/react/linear/menu-dots";
import { CursorClickIcon as CursorClickLinear } from "@solar-icons/react/linear/cursor-click";
import { PenNewSquareIcon as PenNewSquareLinear } from "@solar-icons/react/linear/pen-new-square";
import { PenNewSquareIcon as PenNewSquareBoldDuotone } from "@solar-icons/react/bold-duotone/pen-new-square";
import { SidebarMinimalisticIcon as SidebarMinimalisticLinear } from "@solar-icons/react/linear/sidebar-minimalistic";
import { PenIcon as PenLinear } from "@solar-icons/react/linear/pen";
import { PenIcon as PenBoldDuotone } from "@solar-icons/react/bold-duotone/pen";
import { PhoneIcon as PhoneLinear } from "@solar-icons/react/linear/phone";
import { AddIcon as AddLinear } from "@solar-icons/react/linear/add";
import { RefreshIcon as RefreshLinear } from "@solar-icons/react/linear/refresh";
import { RestartIcon as RestartLinear } from "@solar-icons/react/linear/restart";
import { Buildings3Icon as Buildings3Linear } from "@solar-icons/react/linear/buildings-3";
import { Buildings3Icon as Buildings3BoldDuotone } from "@solar-icons/react/bold-duotone/buildings-3";
import { DocumentTextIcon as DocumentTextLinear } from "@solar-icons/react/linear/document-text";
import { DocumentTextIcon as DocumentTextBoldDuotone } from "@solar-icons/react/bold-duotone/document-text";
import { MagnifierIcon as MagnifierLinear } from "@solar-icons/react/linear/magnifier";
import { SettingsIcon as SettingsLinear } from "@solar-icons/react/linear/settings";
import { SettingsIcon as SettingsBoldDuotone } from "@solar-icons/react/bold-duotone/settings";
import { ShieldWarningIcon as ShieldWarningLinear } from "@solar-icons/react/linear/shield-warning";
import { ShieldCheckIcon as ShieldCheckLinear } from "@solar-icons/react/linear/shield-check";
import { ShieldCheckIcon as ShieldCheckBoldDuotone } from "@solar-icons/react/bold-duotone/shield-check";
import { TagIcon as TagLinear } from "@solar-icons/react/linear/tag";
import { StopwatchIcon as StopwatchLinear } from "@solar-icons/react/linear/stopwatch";
import { TrashBinMinimalisticIcon as TrashBinMinimalisticLinear } from "@solar-icons/react/linear/trash-bin-minimalistic";
import { DangerTriangleIcon as DangerTriangleLinear } from "@solar-icons/react/linear/danger-triangle";
import { UndoLeftRoundIcon as UndoLeftRoundLinear } from "@solar-icons/react/linear/undo-left-round";
import { UserCogIcon as UserCogLinear } from "@solar-icons/react/linear/user-cog";
import { UserCogIcon as UserCogBoldDuotone } from "@solar-icons/react/bold-duotone/user-cog";
import { UserIcon as UserLinear } from "@solar-icons/react/linear/user";
import { UserIcon as UserBoldDuotone } from "@solar-icons/react/bold-duotone/user";
import { UsersGroupTwoRoundedIcon as UsersGroupTwoRoundedLinear } from "@solar-icons/react/linear/users-group-two-rounded";
import { UsersGroupTwoRoundedIcon as UsersGroupTwoRoundedBoldDuotone } from "@solar-icons/react/bold-duotone/users-group-two-rounded";
import { CloseIcon as CloseLinear } from "@solar-icons/react/linear/close";
import { EyeIcon as EyeLinear } from "@solar-icons/react/linear/eye";
import { EyeClosedIcon as EyeClosedLinear } from "@solar-icons/react/linear/eye-closed";
import { DownloadMinimalisticIcon as DownloadMinimalisticLinear } from "@solar-icons/react/linear/download-minimalistic";
import { UploadMinimalisticIcon as UploadMinimalisticLinear } from "@solar-icons/react/linear/upload-minimalistic";
import { UploadMinimalisticIcon as UploadMinimalisticBoldDuotone } from "@solar-icons/react/bold-duotone/upload-minimalistic";
import { CopyIcon as CopyLinear } from "@solar-icons/react/linear/copy";
import { StarIcon as StarLinear } from "@solar-icons/react/linear/star";
import { StarIcon as StarBoldDuotone } from "@solar-icons/react/bold-duotone/star";
import { GalleryIcon as GalleryLinear } from "@solar-icons/react/linear/gallery";
import { FileTextIcon as FileTextLinear } from "@solar-icons/react/linear/file-text";
import { FolderOpenIcon as FolderOpenLinear } from "@solar-icons/react/linear/folder-open";
import { FolderOpenIcon as FolderOpenBoldDuotone } from "@solar-icons/react/bold-duotone/folder-open";
import { FilterIcon as FilterLinear } from "@solar-icons/react/linear/filter";
import { MinusIcon as MinusLinear } from "@solar-icons/react/linear/minus";
import { CircleIcon as CircleLinear } from "@solar-icons/react/linear/circle";
import { QuestionCircleIcon as QuestionCircleLinear } from "@solar-icons/react/linear/question-circle";
import { Tuning2Icon as Tuning2Linear } from "@solar-icons/react/linear/tuning-2";
import { CalendarMinimalisticIcon as CalendarMinimalisticLinear } from "@solar-icons/react/linear/calendar-minimalistic";
import { CalendarMinimalisticIcon as CalendarMinimalisticBoldDuotone } from "@solar-icons/react/bold-duotone/calendar-minimalistic";
import { UserPlusRoundedIcon as UserPlusRoundedLinear } from "@solar-icons/react/linear/user-plus-rounded";
import { UserPlusRoundedIcon as UserPlusRoundedBoldDuotone } from "@solar-icons/react/bold-duotone/user-plus-rounded";
import { CloseCircleIcon as CloseCircleLinear } from "@solar-icons/react/linear/close-circle";
import { Chart2Icon as Chart2Linear } from "@solar-icons/react/linear/chart-2";
import { MinusCircleIcon as MinusCircleLinear } from "@solar-icons/react/linear/minus-circle";
import { ClipboardListIcon as ClipboardListLinear } from "@solar-icons/react/linear/clipboard-list";
import { ClipboardListIcon as ClipboardListBoldDuotone } from "@solar-icons/react/bold-duotone/clipboard-list";
import { FingerprintIcon as FingerprintLinear } from "@solar-icons/react/linear/fingerprint";
import { UserIdIcon as UserIdLinear } from "@solar-icons/react/linear/user-id";
import { UserIdIcon as UserIdBoldDuotone } from "@solar-icons/react/bold-duotone/user-id";
import { LayersIcon as LayersLinear } from "@solar-icons/react/linear/layers";
import { PanelTopIcon as PanelTopLinear } from "@solar-icons/react/linear/panel-top";
import { PaletteIcon as PaletteLinear } from "@solar-icons/react/linear/palette";
import { Widget2Icon as Widget2Linear } from "@solar-icons/react/linear/widget-2";
import { ShareIcon as ShareLinear } from "@solar-icons/react/linear/share";
import { PaletteRoundIcon as PaletteRoundLinear } from "@solar-icons/react/linear/palette-round";
import { TableIcon as TableLinear } from "@solar-icons/react/linear/table";
import { TextFieldFocusIcon as TextFieldFocusLinear } from "@solar-icons/react/linear/text-field-focus";
import { TextFormatIcon as TextFormatLinear } from "@solar-icons/react/linear/text-format";
import { CpuIcon as CpuLinear } from "@solar-icons/react/linear/cpu";
import { CpuBoltIcon as CpuBoltLinear } from "@solar-icons/react/linear/cpu-bolt";
import { SdCardIcon as SdCardLinear } from "@solar-icons/react/linear/sd-card";
import { ServerSquareIcon as ServerSquareLinear } from "@solar-icons/react/linear/server-square";
import { ServerSquareIcon as ServerSquareBoldDuotone } from "@solar-icons/react/bold-duotone/server-square";
import { WrenchIcon as WrenchLinear } from "@solar-icons/react/linear/wrench";
import { FlaskIcon as FlaskLinear } from "@solar-icons/react/linear/flask";

/** ชนิดของไอคอนที่ส่งต่อกันได้ (เช่น ไอคอนของเมนู) */
export type AppIcon = Icon;
export type { IconProps as AppIconProps } from "@solar-icons/react/lib/types";

/**
 * ไอคอนสองสไตล์: ปกติแสดง idle (Linear) เมื่อเป็นลูกตรงของสิ่งที่มี data-active หรือ aria-current="page" แสดง active (Bold Duotone)
 * สลับด้วย CSS ใน globals.css (.app-icon-idle / .app-icon-active) จึงไม่ต้องส่ง prop สถานะ
 */
function withActive(Idle: Icon, Active: Icon): AppIcon {
  const Dual = forwardRef<SVGSVGElement, Parameters<Icon>[0]>(function Dual({ className, ...props }, ref) {
    return (
      <>
        <Idle ref={ref} className={cn("app-icon-idle", className)} {...props} />
        <Active className={cn("app-icon-active", className)} {...props} />
      </>
    );
  });
  return Dual as AppIcon;
}
export const Activity: AppIcon = withActive(PulseLinear, PulseBoldDuotone);
export const Bell: AppIcon = BellLinear;
export const BellOff: AppIcon = BellOffLinear;
export const Building2: AppIcon = withActive(BuildingsLinear, BuildingsBoldDuotone);
export const CalendarDays: AppIcon = withActive(CalendarLinear, CalendarBoldDuotone);
export const Check: AppIcon = CheckLinear;
export const CheckIcon: AppIcon = CheckLinear;
export const ChevronDown: AppIcon = AltArrowDownLinear;
export const ChevronDownIcon: AppIcon = AltArrowDownLinear;
export const ChevronLeft: AppIcon = AltArrowLeftLinear;
export const ChevronLeftIcon: AppIcon = AltArrowLeftLinear;
export const ChevronRight: AppIcon = AltArrowRightLinear;
export const ChevronRightIcon: AppIcon = AltArrowRightLinear;
export const ChevronUpIcon: AppIcon = AltArrowUpLinear;
export const ChevronsUpDownIcon: AppIcon = ChevronsUpDownLinear;
export const CircleAlert: AppIcon = DangerCircleLinear;
export const CircleCheck: AppIcon = CheckCircleLinear;
export const Clock: AppIcon = ClockCircleLinear;
export const Crown: AppIcon = CrownLinear;
export const Database: AppIcon = DatabaseLinear;
export const ExternalLink: AppIcon = SquareArrowRightUpLinear;
export const GitCommitHorizontal: AppIcon = GitCommitLinear;
export const Globe: AppIcon = GlobalLinear;
export const History: AppIcon = HistoryLinear;
export const House: AppIcon = withActive(Home2Linear, Home2BoldDuotone);
export const Inbox: AppIcon = InboxLinear;
export const Info: AppIcon = withActive(InfoCircleLinear, InfoCircleBoldDuotone);
export const KeyRound: AppIcon = withActive(KeyLinear, KeyBoldDuotone);
export const LayoutGrid: AppIcon = withActive(WidgetLinear, WidgetBoldDuotone);
export const LifeBuoy: AppIcon = HelpLinear;
export const Link2: AppIcon = LinkMinimalistic2Linear;
export const ListChecks: AppIcon = withActive(ChecklistMinimalisticLinear, ChecklistMinimalisticBoldDuotone);
export const Lock: AppIcon = LockKeyholeMinimalisticLinear;
export const LogIn: AppIcon = Login2Linear;
export const LogOut: AppIcon = Logout2Linear;
export const Mail: AppIcon = withActive(LetterLinear, LetterBoldDuotone);
export const MessageCircle: AppIcon = ChatRoundLinear;
export const MoreHorizontalIcon: AppIcon = MenuDotsLinear;
export const MousePointerClick: AppIcon = CursorClickLinear;
export const NotebookPen: AppIcon = withActive(PenNewSquareLinear, PenNewSquareBoldDuotone);
export const PanelLeftIcon: AppIcon = SidebarMinimalisticLinear;
export const Pencil: AppIcon = withActive(PenLinear, PenBoldDuotone);
export const Phone: AppIcon = PhoneLinear;
export const Plus: AppIcon = AddLinear;
export const RefreshCw: AppIcon = RefreshLinear;
export const RotateCcw: AppIcon = RestartLinear;
export const School: AppIcon = withActive(Buildings3Linear, Buildings3BoldDuotone);
export const ScrollText: AppIcon = withActive(DocumentTextLinear, DocumentTextBoldDuotone);
export const Search: AppIcon = MagnifierLinear;
export const SearchIcon: AppIcon = MagnifierLinear;
export const Settings: AppIcon = withActive(SettingsLinear, SettingsBoldDuotone);
export const ShieldAlert: AppIcon = ShieldWarningLinear;
export const ShieldCheck: AppIcon = withActive(ShieldCheckLinear, ShieldCheckBoldDuotone);
export const Tag: AppIcon = TagLinear;
export const Timer: AppIcon = StopwatchLinear;
export const Trash2: AppIcon = TrashBinMinimalisticLinear;
export const TriangleAlert: AppIcon = DangerTriangleLinear;
export const Undo2: AppIcon = UndoLeftRoundLinear;
export const UserCog: AppIcon = withActive(UserCogLinear, UserCogBoldDuotone);
export const UserRound: AppIcon = withActive(UserLinear, UserBoldDuotone);
export const Users: AppIcon = withActive(UsersGroupTwoRoundedLinear, UsersGroupTwoRoundedBoldDuotone);
export const X: AppIcon = CloseLinear;
export const XIcon: AppIcon = CloseLinear;
export const Eye: AppIcon = EyeLinear;
export const EyeClosed: AppIcon = EyeClosedLinear;
export const Download: AppIcon = DownloadMinimalisticLinear;
export const Upload: AppIcon = withActive(UploadMinimalisticLinear, UploadMinimalisticBoldDuotone);
export const Copy: AppIcon = CopyLinear;
export const Star: AppIcon = StarLinear;
/** ดาวทึบสองชั้น: เมนูนี้เป็นทางลัดแล้ว (ดาวในเมนูทั้งหมด และที่หัวหน้า) */
export const StarFilled: AppIcon = StarBoldDuotone;
/** ปุ่ม "รูป" ในแถบพิมพ์ของแชท */
export const ImageIcon: AppIcon = GalleryLinear;
export const FileText: AppIcon = FileTextLinear;
export const FolderOpen: AppIcon = withActive(FolderOpenLinear, FolderOpenBoldDuotone);
export const ListFilter: AppIcon = FilterLinear;
export const Minus: AppIcon = MinusLinear;
export const Circle: AppIcon = CircleLinear;
export const CircleHelp: AppIcon = QuestionCircleLinear;
export const SlidersHorizontal: AppIcon = Tuning2Linear;
export const Calendar: AppIcon = withActive(CalendarMinimalisticLinear, CalendarMinimalisticBoldDuotone);
export const User: AppIcon = UserLinear;
export const UserPlus: AppIcon = withActive(UserPlusRoundedLinear, UserPlusRoundedBoldDuotone);
export const XCircle: AppIcon = CloseCircleLinear;
export const ChartColumn: AppIcon = Chart2Linear;
export const CircleMinus: AppIcon = MinusCircleLinear;
export const ClipboardList: AppIcon = withActive(ClipboardListLinear, ClipboardListBoldDuotone);
export const Fingerprint: AppIcon = FingerprintLinear;
export const IdCard: AppIcon = withActive(UserIdLinear, UserIdBoldDuotone);
export const Layers: AppIcon = LayersLinear;
export const LayoutPanelTop: AppIcon = PanelTopLinear;
export const Palette: AppIcon = PaletteLinear;
export const Shapes: AppIcon = Widget2Linear;
export const Share2: AppIcon = ShareLinear;
export const SwatchBook: AppIcon = PaletteRoundLinear;
export const Table2: AppIcon = TableLinear;
export const TextCursorInput: AppIcon = TextFieldFocusLinear;
export const Type: AppIcon = TextFormatLinear;
export const Cpu: AppIcon = CpuLinear;
export const MemoryStick: AppIcon = CpuBoltLinear;
export const HardDrive: AppIcon = SdCardLinear;
export const Server: AppIcon = withActive(ServerSquareLinear, ServerSquareBoldDuotone);
export const Wrench: AppIcon = WrenchLinear;
export const FlaskConical: AppIcon = FlaskLinear;
