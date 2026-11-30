import Swal from "sweetalert2";

export function sukses(pesan) {
  return Swal.fire({ icon: "success", title: pesan });
}

export function gagal(pesan) {
  return Swal.fire({ icon: "error", title: pesan });
}

export function info(pesan) {
  return Swal.fire({ icon: "info", title: pesan });
}

export function dialog({ judul, teks, ikon = "info", labelYa = "Mengerti" } = {}) {
  return Swal.fire({
    title: judul,
    text: teks,
    icon: ikon,
    confirmButtonText: labelYa,
    confirmButtonColor: "#4f46e5",
  });
}

export function konfirmasi({
  judul,
  teks = "Tindakan ini tidak dapat dibatalkan.",
  labelBatal = "Batal",
  labelYa = "Ya, hapus",
  ikon = "warning",
} = {}) {
  return Swal.fire({
    title: judul,
    text: teks,
    icon: ikon,
    showCancelButton: true,
    confirmButtonText: labelYa,
    cancelButtonText: labelBatal,
    confirmButtonColor: "#e11d48",
    reverseButtons: true,
  }).then((hasil) => Boolean(hasil.isConfirmed));
}
