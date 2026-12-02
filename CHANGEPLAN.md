# CHANGEPLAN — miniapp bookings connected to the PMS (路客云)

Status: implemented 2026-11-15, including revision 2 in §7 — one app, two sections (see `CHANGELOG.md` 2.11.0). Target version **2.11.0** (versionCode 287).
Backend half and full design: `../ruyuancloud/CHANGEPLAN.md`.

## 1. Where we are

- The old miniapp (`../uniproject`) booked through the PHP backend, which read the
  calendar from 路客云 and pushed each paid order to it.
- This app (2.10.0) already has the whole customer chain against `ruyuancloud`:
  listing → per-night calendar → quote → hold → pay → 我的订单. Nothing in it talks to
  the PMS, and it must not: the PMS token lives on the server only.
- So "book like it used to" is mostly a backend change. The same endpoints
  (`/api/book/availability`, `/room-type-availability`, `/quote`, `/hold`) start
  returning 路客云 price and availability for PMS-mapped rooms, and the server pushes
  paid orders to 路客云 on its own.

## 2. What changes in the miniapp

### 2.1 Calendar reasons (`shared/types/booking.ts`)

- Add `pms_unavailable: '暂不可订'` to `UNAVAIL_LABEL`. The backend sends this reason
  when 路客云 cannot be reached and there is no recent copy of its calendar. Without the
  label the cell would fall back to 「已订」, which is wrong.
- No other calendar change: sold-out nights arrive as `booked`, nights 路客云 does not
  sell as `closed`, prices are already per night.

### 2.2 Error surfacing on quote / hold

- The backend may now answer **503** with 「房态服务暂时不可用，请稍后再试」 when the PMS is
  down, and **409** 「该房源在所选日期已被预订」 when the live PMS check at hold time fails.
- Verify `shared/api/client.ts` and the detail pages (`pages/minsu/detail.vue`,
  `pages/hotel/detail.vue`) show the server message for both and, on 409, reload the
  month so the calendar reflects what the PMS just said. Fix where they do not.

### 2.3 Staff order detail: PMS sync status (`pages/emp/order/detail.vue`)

- `ReservationDetail` gains optional `pms?: PmsSync`
  (`state`, `pms_order_id`, `last_error`, `updated_at`).
- New card 「路客云同步」 shown only when `pms` is present:
  - state label: 待同步 / 同步中 / 已同步 / 待人工核对 / 同步失败 / 待取消 / 已取消 / 取消失败;
  - 路客云 order id when synced;
  - last error text for the problem states;
  - **重试同步** for `failed` / `unknown` / `cancel_failed`
    (`POST /api/pms/orders/{no}/retry`, needs `booking.manage`). For `unknown` the
    button first warns that the order may already exist in 路客云 and must be checked
    there, because a blind retry can create a duplicate.
- `shared/api/endpoints.ts` + `booking.api.ts`: `pmsOrderRetry(no)`.

### 2.4 Not changed

- Customer pages do not show PMS state; for the guest the order is simply 已确认.
- Mock mode: `REAL_BACKEND=false` keeps working; mocks do not emit `pms`.
- The legacy multi-room cart (`pages/order/create.vue`, mock only) stays as is.
- Uncommitted work already in the tree (lease/contract/pay/bill files) is left alone.

## 3. Housekeeping

- `manifest.json`: `versionName` 2.11.0, `versionCode` 287.
- `CHANGELOG.md`: new 2.11.0 block on top, backend dependency marked 已实现 with a
  pointer to `ruyuancloud/CHANGEPLAN.md` / `CHANGELOG.md`.

## 4. Verification

- Type check (`vue-tsc` / the project's tsconfig) on the touched files.
- With the backend running locally against a fake PMS: mapped room shows PMS prices;
  sold-out night reads 已订; hold on a night the PMS refuses shows the 409 text; staff
  detail shows the sync card and the retry button works.
- Real-device check (WeChat pay cannot be driven from the simulator) is left to the
  owner; listed in the changelog as not verified by me.

## 5. Self-review notes

- *Is a frontend change needed at all?* Only three small ones; resisting a rewrite of
  booking screens that already work.
- *Unknown reason falling back to 「已订」* → explicit label added.
- *Retry on `unknown` can duplicate a PMS order* → confirmation dialog explains it.
- *Version bump collides with unreleased 2.10.x* → 2.10.0/2.10.1 are still 待上线 in the
  changelog; 2.11.0 stacks on top, per the file's own convention.

## 6. Revision 2026-11-15 (after the owner's go-live decisions)

No further miniapp code change was needed. The decisions were implemented in the
backend, and they change what these pages display without changing field shapes:

- Hotel orders show the room **type** in place of the room number until check-in
  (`room_no` carries the type name on the customer endpoints).
- Listing cards, hotel "from" prices and room-type prices show 路客云's price when no
  dates are chosen.
- With the link on, only rooms mapped to 路客云 appear on the 民宿 / 酒店 lists.

Details: `../ruyuancloud/CHANGEPLAN.md` §9 and the 2.11.0 block in `CHANGELOG.md`.

## 7. Revision 2 — one app, two sections (2026-11-15)

Owner's direction: short-stay booking (路客云-style) and long-term leasing (寓小二-style)
are two businesses and must not be mixed. Chosen scope: keep one miniapp, make the two
customer areas separate, so it can become two apps later without rework.

### 7.1 Where they are mixed in the miniapp

| Mixing | Effect |
|---|---|
| `pages/pay/index.vue` is one cashier for a short-stay hold **and** a rent bill, switching on `mode` | every change to one flow risks the other (the hold-refusal bug sat in the rent-bill error path) |
| `shared/types/listing.ts` + `shared/api/listing.api.ts` hold 民宿, 酒店, 出租, 出售 together | short-stay pages import long-term shapes and the reverse |
| home page presents four equal entries | the two businesses read as one catalogue |

Page folders are already per business (`minsu`, `hotel`, `order` vs `rent`, `sale`,
`lease`, `me/bills`, `me/contracts`), so routes do not move.

### 7.2 Changes

1. **Cashier split.** `pages/order/pay.vue` (new) is the short-stay checkout: guest
   contact, hold, countdown, pay, back to 我的订单. `pages/pay/index.vue` keeps only
   rent-bill payment (and the legacy mock bill), with its existing route so links in
   bills, contracts and push messages keep working. Shared underneath: `usePayment`
   only (the payment gateway is common infrastructure).
2. **Listing types and API split.** `shared/types/stay.ts` + `shared/api/stay.api.ts`
   (民宿, 酒店) and `shared/types/estate.ts` + `shared/api/estate.api.ts` (出租, 出售).
   `shared/types/listing.ts` shrinks to what both genuinely share (media, geo, the raw
   `/api/browse` card shapes, amenity labels). Pages import only their own side.
3. **Home page.** Two labelled sections: 订房 (date bar, 民宿, 酒店, featured stays) and
   租房 · 买房 (出租, 出售 entries). The date bar belongs to 订房 only.
4. No change to staff pages or to routes other than the new checkout page.

### 7.3 Verification and limits

- `vue-tsc` on every touched file; grep that no short-stay page imports `estate` and no
  long-term page imports `stay`.
- Not run on a device by me: the new checkout page and the trimmed rent-bill page both
  need the owner's device test (WeChat pay cannot be driven from the simulator).
- `pages/pay/index.vue` carries the owner's uncommitted edits; the split keeps them in
  whichever page they belong to (scan-to-pay defaults → rent bill page; shared QR sheet
  → both).
