"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronDown, Stethoscope, UserRound } from "lucide-react";
import { pick, type Doctor, type Service } from "@/lib/content";
import { doctorMatchesService } from "@/lib/booking";

export function QuickBook({
  services,
  doctors,
}: {
  services: Service[];
  doctors: Doctor[];
}) {
  const t = useTranslations();
  const locale = useLocale() === "fr" ? "fr" : "en";
  const router = useRouter();
  const [service, setService] = useState("");
  const [doctor, setDoctor] = useState("");
  const selectedService = services.find((item) => item.id === service);
  const eligibleDoctors = selectedService
    ? doctors.filter((item) => doctorMatchesService(item, selectedService))
    : [];

  return (
    <form
      className="quick-book"
      onSubmit={(event) => {
        event.preventDefault();
        const params = new URLSearchParams({ service });
        if (doctor) params.set("doctor", doctor);
        router.push("/book?" + params);
      }}
    >
      <label>
        <span className="quick-icon">
          <Stethoscope />
        </span>
        <span>
          {t("common.services")}
          <select
            required
            value={service}
            onChange={(e) => {
              setService(e.target.value);
              setDoctor("");
            }}
          >
            <option value="">{t("booking.chooseService")}</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {pick(s, locale, "name")}
              </option>
            ))}
          </select>
        </span>
        <ChevronDown size={18} />
      </label>
      <label>
        <span className="quick-icon">
          <UserRound />
        </span>
        <span>
          {t("calendar.filterDoctor")}
          <select value={doctor} onChange={(e) => setDoctor(e.target.value)}>
            <option value="">{t("calendar.allDoctors")}</option>
            {eligibleDoctors.map((d) => (
              <option key={d.id} value={d.id}>
                Dr. {d.firstName} {d.lastName}
              </option>
            ))}
          </select>
        </span>
        <ChevronDown size={18} />
      </label>
      <button className="btn-primary" type="submit">
        {t("booking.chooseTime")} <ArrowRight size={20} />
      </button>
    </form>
  );
}
