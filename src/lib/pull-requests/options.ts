export const AUTHOR_NAMES = [
  "Đông Mai Thanh Trí (dongmtt)",
  "Nguyễn Hoàng Minh (minhnh1)",
  "Nguyễn Quốc Hùng (hungnq1)",
  "Nguyễn Thanh Bình (binhnt4)",
  "Hà Quốc Minh Đức (duchqm)",
  "Đặng Thế Duy (duydt2)",
  "Lưu Vĩnh Khôi (khoilv)",
  "Nguyễn Đức Tuấn (tuannd4)",
  "Đào Xuân Mai (maidx)",
  "Lã Đức Hùng (hungld4)",
  "Phạm Huy Hoàng (hoangph2)",
  "Nguyễn Anh Đức (ducna4)",
  "Nguyễn Bá Nghĩa (nghianb)",
  "Đặng Trường An (andt)",
  "Cao Quốc Trung (trungcq)"
] as const;

export const SERVICE_NAMES = [
  "lift-be-initial-booking",
  "lift-be-ancillary",
  "lift-be-trip",
  "lift-be-availability",
  "lift-be-user",
  "lift-be-check-in"
] as const;

export const RELEASE_WORKSTREAMS = ["Initial Booking", "Ancillary", "Managed Booking", "Customer", "Check-in"] as const;

export type AuthorName = (typeof AUTHOR_NAMES)[number];
export type ServiceName = (typeof SERVICE_NAMES)[number];
export type ReleaseWorkstream = (typeof RELEASE_WORKSTREAMS)[number];
