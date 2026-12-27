# Images to replace

Every photo in this build is a generated placeholder — a labeled block showing
what goes there and at what size. Nothing else changed: same file name, same
path, same folder. Drop a real file in with the **exact same name** and it
is picked up automatically; no code change needed.

| File | Used for | Replace with | Size |
|---|---|---|---|
| `public/images/hero/clinic-hero.jpg` | Landing page hero banner | A real photo of your clinic, reception area, or team — something warm and welcoming, not a stock "doctor pointing at tablet" shot | 1600×900 (16:9), JPG |
| `public/images/doctors/doctor-1.jpg` | "Clinic Doctor" on the team / landing section | A real headshot of that doctor, or a neutral placeholder if the clinic doctor stays clinic data | 600×600, square, JPG |
| `public/images/doctors/doctor-2.jpg` | "Clinic Therapist" on the team / landing section | Same as above | 600×600, square, JPG |
| `public/images/services/cardiology.jpg` | Cardiology row in the services list | A relevant photo (equipment, consultation, icon-style graphic) | 800×600, JPG |
| `public/images/services/dentistry.jpg` | Dentistry row in the services list | Same idea | 800×600, JPG |
| `public/images/services/general-medicine.jpg` | General medicine row | Same idea | 800×600, JPG |
| `public/images/services/pediatrics.jpg` | Pediatrics row | Same idea | 800×600, JPG |
| `public/logos/logo.svg` | Header, footer, auth brand panel, favicon source | **Not replaced** — left as-is. Swap this for your real logo (SVG preferred so it stays crisp at every size). | any, SVG |

## Notes

- Doctor and service photos are shown as **cropped squares/rectangles** in
  the UI, so pick images where the subject is centered — tight crops on the
  sides get cut off.
- JPG is fine for all photos; keep each file under ~300 KB so pages load
  fast. PNG works too if you keep the same file extension used above, or
  update the `src` in the component that references it if you change the
  extension.
- The appointment calendar does **not** use patient photos — it shows an
  initials circle instead, so there is nothing to supply there.
