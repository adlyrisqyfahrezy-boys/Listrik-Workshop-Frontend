import Swal from "sweetalert2";

export function sukses(pesan) {
  return Swal.fire({
    icon: "success",
    title: pesan,
    confirmButtonText: "Oke",
  });
}

export function gagal(pesan) {
  return Swal.fire({
    icon: "error",
    title: pesan,
    confirmButtonText: "Mengerti",
  });
}

export function info(pesan) {
  return Swal.fire({
    icon: "info",
    title: pesan,
    confirmButtonText: "Mengerti",
  });
}

export function dialog({ judul, teks, ikon = "info", labelYa = "Mengerti" } = {}) {
  return Swal.fire({
    title: judul,
    text: teks,
    icon: ikon,
    confirmButtonText: labelYa,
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
    customClass: {
      confirmButton: "swal2-confirm-bahaya",
    },
    reverseButtons: true,
  }).then((hasil) => Boolean(hasil.isConfirmed));
}
