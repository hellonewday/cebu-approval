export const AUTHOR_NAMES = [
  "Đông Mai Thanh Trí (dongmtt)",
  "Nguyễn Hoàng Minh (minhnh1)",
  "Nguyễn Quốc Hùng (hungnq1)",
  "Nguyễn Thanh Bình (binhnt4)",
  "Hà Quốc Minh Đức (duchqm)",
  "Đặng Thế Duy (duydt2)",
  "Lưu Vĩnh Khôi (khoilv)",
  "Nguyễn Đức Tuấn (tuannd4)",
] as const;

export const SERVICE_NAMES = [
  "lift-be-initial-booking",
  "lift-be-ancillary",
  "lift-be-trip",
  "lift-be-availability",
] as const;

export type AuthorName = (typeof AUTHOR_NAMES)[number];
export type ServiceName = (typeof SERVICE_NAMES)[number];
