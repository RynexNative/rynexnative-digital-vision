import { useSearchParams } from "react-router-dom"
import { ErrorState, ListSkeleton } from "@/features/dashboard/ui"
import { useMedicineDay } from "@/features/farm/api"
import { PrintPage, td, th } from "@/features/farm/PrintPage"
import { num, shortDate } from "@/features/farm/types"

const time = (value: string | null) => (value ? value.slice(0, 5) : "")

/** The day's medicine and vaccines on paper: every dose, given or not, by whom, and what is late */
export default function MedicineReportPage() {
  const [params] = useSearchParams()
  const { data, isLoading, isError, refetch } = useMedicineDay(params.get("date") ?? "")
  if (isLoading) return <ListSkeleton rows={3} />
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />
  const t = data.totals
  const weekday = new Date(`${data.date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "long" })

  return (
    <PrintPage
      title="Daily medicine & vaccine report"
      subtitle={
        <>
          {weekday} {shortDate(data.date)} · {t.doses} dose{t.doses === 1 ? "" : "s"} due: {t.given} given, {t.missed} not given, {t.not_recorded}{" "}
          {data.is_past ? "not recorded" : "still to give"}
        </>
      }
    >
      <h2 className="font-semibold mb-2">Doses</h2>
      {data.treatments.length === 0 ? (
        <p className="text-sm text-slate-500 mb-6">No medicine or vaccine was due on this day.</p>
      ) : (
        <div className="overflow-x-auto mb-8">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={th}>Batch</th>
                <th className={th}>Medicine / vaccine</th>
                <th className={th}>Dose & how</th>
                <th className={th}>Course day</th>
                <th className={th}>Time</th>
                <th className={th}>Result</th>
                <th className={th}>By / note</th>
              </tr>
            </thead>
            <tbody>
              {data.treatments.flatMap((item) =>
                item.slots.map((slot, i) => (
                  <tr key={`${item.id}-${slot.slot}`}>
                    <td className={td}>
                      {i === 0 && (
                        <>
                          <span className="font-semibold">{item.batch_code}</span>
                          <span className="block text-xs text-slate-500">{num(item.birds)} birds</span>
                        </>
                      )}
                    </td>
                    <td className={td}>
                      {i === 0 && (
                        <>
                          <span className="font-semibold">{item.product}</span>
                          <span className="block text-xs text-slate-500">{[item.kind_label, item.reason].filter(Boolean).join(" · ")}</span>
                        </>
                      )}
                    </td>
                    <td className={`${td} !whitespace-normal min-w-[10rem]`}>{i === 0 && [item.dose, item.route_label].filter(Boolean).join(" · ")}</td>
                    <td className={td}>{i === 0 && (item.days > 1 ? `${item.day_number} of ${item.days}` : "Single")}</td>
                    <td className={td}>{slot.label}</td>
                    <td className={td}>
                      {slot.status === "given" ? (
                        <span className="font-semibold text-emerald-700">✓ Given{slot.given_at ? ` ${time(slot.given_at)}` : ""}</span>
                      ) : slot.status === "missed" ? (
                        <span className="font-semibold text-red-700">✗ Not given</span>
                      ) : (
                        <span className={data.is_past ? "font-semibold text-red-700" : "text-slate-500"}>{data.is_past ? "Not recorded" : "To give"}</span>
                      )}
                    </td>
                    <td className={`${td} !whitespace-normal min-w-[8rem]`}>{[slot.recorded_by?.name, slot.note].filter(Boolean).join(" · ")}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      )}

      {data.overdue_vaccines.length > 0 && (
        <>
          <h2 className="font-semibold mb-2 text-red-700">Vaccinations late or not recorded</h2>
          <ul className="text-sm mb-8 list-disc pl-5">
            {data.overdue_vaccines.map((v) => (
              <li key={v.id}>
                <span className="font-semibold">{v.batch_code}</span>: {v.product}, due {shortDate(v.due_on)} ({v.days_late} day{v.days_late === 1 ? "" : "s"} ago)
              </li>
            ))}
          </ul>
        </>
      )}

      {data.withdrawals.length > 0 && (
        <>
          <h2 className="font-semibold mb-2">Not for sale yet (withdrawal)</h2>
          <ul className="text-sm mb-8 list-disc pl-5">
            {data.withdrawals.map((w) => (
              <li key={w.batch}>
                <span className="font-semibold">{w.batch_code}</span> had {w.product}: sell from {shortDate(w.sell_from)}
              </li>
            ))}
          </ul>
        </>
      )}

      {data.coming_up.length > 0 && (
        <>
          <h2 className="font-semibold mb-2">Coming up in the next 7 days</h2>
          <ul className="text-sm mb-8 list-disc pl-5">
            {data.coming_up.map((c) => (
              <li key={c.id}>
                {shortDate(c.start_date)}: <span className="font-semibold">{c.batch_code}</span> · {c.product}
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="grid sm:grid-cols-2 gap-8 mt-10 text-sm">
        <p className="border-t border-slate-400 pt-2">Given by (name & signature)</p>
        <p className="border-t border-slate-400 pt-2">Checked by (name & signature)</p>
      </div>
    </PrintPage>
  )
}
