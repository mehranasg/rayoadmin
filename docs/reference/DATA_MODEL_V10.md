# مرجع داده و API جاری

مبنای بررسی: `main` پس از commit `1c31f0f` (2026-10-05). **Inferred from current code**: schema رسمی جامع JSON Schema/OpenAPI در مخزن وجود ندارد. جدول‌ها از `js/config.js`، adapterها، سازنده/مصرف‌کنندهٔ رکورد و QA استخراج شده‌اند؛ DTO مستقر، تعداد دادهٔ زنده و الزام‌های خارج از این مخزن `Unverified` هستند. تمام مثال‌ها ساختگی و برای تشریح قراردادند.

## ۱. مالکیت، شناسه و روابط

| مفهوم | مالک حقیقت | رابطه و سازگاری |
|---|---|---|
| قلم | `pricing.ingredients` | `id` مرجع؛ `code` و `sepids` حفظ شوند؛ آرشیو با `isArchived`, `archivedAt/By`, `archiveReason`؛ کد قلم حذف‌شده در `pricing.settings.retiredIngredientCodes` |
| آیتم/رسپی | `pricing.menuItems/recipes/recipeVersions` | خط به menuItemId و ingredientId؛ نسخهٔ تاریخ‌دار |
| تأمین‌کننده | `suppliers.suppliers` | id و code هر دو در دادهٔ Legacy مصرف می‌شوند |
| تأمین قلم | `suppliers.supplierItems` | ingredientId به کاتالوگ؛ supplierCode/شناسه طبق رکورد موجود |
| خرید/پرداخت/رسید | `inventory` | UI در تأمین یا انبار؛ سند دوم نسازید |
| مقدار موجودی | baseline و دفتر `inventory` | balance خروجی محاسبه است؛ `trackedIngredients` کنترل/fallback قدیمی |
| پرسنل/حقوق/تنظیمات عمومی | `hr` در Client، `personnel` در Backend | personnelId به فرد؛ شناسه/نام تاریخی حفظ شوند |
| صندوق/تحلیل فروش | `cashreport` | reports با salesAnalytics یکی نیست |
| فروش برای مصرف انبار | `inventory.salesPeriods` | menuItemId و productionLocationId/نگاشت تولید |
| مقصد وجوه | `cashreport.transferAccounts/cashRecipients` | شناسهٔ حساب/شخص و snapshot مالک |
| مصرف/بازگرداندن وجه | `finance.entries` | custodyKind و account/recipient؛ به صندوق لینک معنایی دارد |
| بدهی عمومی/چک | `finance.obligations/settlements/checks` | از supplier debt جدا؛ منبع تأمین را کپی نکند |
| دارایی | `assets.assets` | دارایی بادوام با قلم کاتالوگ یکی نیست |

`suppliers.items` mirror/archive سازگاری است (`Deprecated` برای توسعهٔ مرجع جدید)، حذفش بدون migration مجاز نیست. تطبیق براساس نام یا شباهت نام، کلید رابطه نیست. ID موجود حتی در صورت تغییر نام ثابت می‌ماند. snapshotهای نام/کد/قیمت/واحد هنگام تغییر master بازنویسی نمی‌شوند.

## ۲. اسناد ماژول

آرایه/شیءهای ثبت‌شده در `MODULE_FIELDS` با نام دقیق زیرند. این فهرست **تمام دادهٔ مصرفی برنامه نیست**؛ extensionهای بعدی در جدول بعد آمده‌اند. برای Save فقط سند کامل Loadشده و معتبر قابل استفاده است.

| Client → Backend | شیءها | آرایه‌ها |
|---|---|---|
| `hr → personnel` | meta, lists, settings (از جمله `adminUsers[]`: id، username، displayName، salt، passwordHash = SHA-256 از `salt:password`، status، fullAccess، sections[] کلیدهای منو و دسترسی عملیاتی `inventoryEdit`، createdAt/By، updatedAt/By؛ افزودنی و بدون مایگریشن، غیرفعال‌سازی به‌جای حذف), salaryModel, floorMap | personnel, weeklyPlans, monthlyPlans, shiftRecords, monthlyAdjustments, tipGroups, penaltiesRewards, delays, payments, consumptions, leaves, leaveRequests, payrollClosures, staffingRequirements, holidays, changeLog |
| `suppliers` | meta, lists | suppliers, items, supplierItems, purchaseRequests, changeLog |
| `pricing` | meta, settings, lists | ingredients, menuItems, recipes, recipeVersions, priceHistory, ingredientPriceHistory, changeLog |
| `inventory` | meta, settings | trackedIngredients, periods, itemMappings, changeLog, purchaseInvoices, supplierPayments, stockReceipts, wasteRecords, wasteShiftDeclarations, consumptionRecords, salesPeriods, stocktakes, locations, openingBalances, inventoryMovements, periodClosures, operationalUsagePeriods, operationalConsumptionProfiles, beverageDailyControls |
| `cashreport` | meta, settings, salesAnalytics | cashiers, transferAccounts, cashRecipients, reports, changeLog |
| `assets` | meta, settings, lists | assets, maintenanceRecords, quantityTransactions, assetIncidents, counts, changeLog |
| `finance` | meta, settings | entries, monthlyOverrides, changeLog |
| `survey` | meta, settings | responses, changeLog |
| `errorlog` | meta | entries |
| `sepidsaudit` | meta, settings | importBatches, rawBlocks, events, eventItems, changes, alerts, reviews, links |
| `attendance` | meta, settings (قوانین شیفت حضور و غیاب) | punches, importBatches, overrides, monthSaves, auditLog, changeLog |

| extension واقعی | شاهد | قاعده |
|---|---|---|
| HR: workViolations, protocols, checklistTemplates, checklistRecords | 23، 29 و Seed HR | حذف به‌دلیل نبود در MODULE_FIELDS ممنوع |
| HR: advanceRequests, reservations؛ پیام روز/شیفت در settings/ساختارهای مربوط | 22، 34 و 37 | دادهٔ operational؛ Reset نیز باید این بخش‌ها را بشناسد |
| HR: attendanceLogs, attendanceCorrections, settings.attendanceDeviceMap (و اختیاری settings.attendanceStandardHours) | 18، 19 و 22 | ریز کارکرد دستگاه و درخواست اصلاح؛ جزئیات زیر جدول. حذف فیزیکی ممنوع (ورود دوباره نسخهٔ قبلی را `replaced` می‌کند) |
| HR: payments[].tipSettlement/tipAllocations | 00، 37 و `qa_tip_monthly_settlement.js` | هر allocation به tipGroupId؛ مبلغ پرداخت/گردکردن جدا |
| HR: personnel[].accommodation.equipment | 44 | وسایل تحویلی با type/quantity/deliveredAt/notes در پرونده |
| inventory.supplierDirectDebts | 42 | بدهی مستقیم/مانده اولیه، مستقل از stock receipt |
| inventory.spotCounts | 32 | شمارش هفتگی اقلام مصرفی عملیاتی؛ مبنای موجودی نیست |
| inventory.settings.consumptionAlerts | 32، 46 | آستانه‌های تب «مدیریت مصرف» و `overrides[]` کالا/گروه؛ نبود = پیش‌فرض؛ ذخیره با Load تازه و رویداد `CONSUMPTION_ALERTS_CHANGED`؛ [ضمیمه](CONSUMPTION_MANAGEMENT.md) |
| inventory.settings.itemControlLevels, lightMaxGapDays, spotAlertPercent | 32 | سطح کنترل اقلام و آستانه‌ها؛ [کنترل تک‌انبار](UNIFIED_INVENTORY_CONTROL.md) |
| finance.costForecast | 20 | پیش‌بینی و هزینهٔ واقعی ماه (پایین‌تر) |
| finance.parties, obligations, settlements, checks | 20::ensure | فهرست‌های واقعی جاری با وجود نبود در MODULE_FIELDS |
| cashreport.salesAnalytics.daily/monthly/itemDaily | 24، 28 | object حاوی آرایه؛ Query collection می‌تواند مسیر نقطه‌ای داشته باشد |

Gateway با spread سطح بالا و merge شیءهای شناخته‌شده unknown fields را نگه می‌دارد؛ آرایه‌های شناخته‌شده را نرمال می‌کند. schema HR عمدتاً raw برگردانده می‌شود و `migrate` هسته آن را تکمیل می‌کند. نبود یا نوع نادرست یک آرایه ممکن است [] شود؛ این validation کامل یا اثبات completeness نیست. adapterها باید نتیجهٔ خطا/Query ناقص را از Load کامل جدا نگه دارند.

## ۳. فرهنگ رکوردها

الزام‌ها در این بخش الزام فرم/مصرف فعلی‌اند، نه validation عمومی Server. فیلدهای legacy اختیاری را با default حدسی به دادهٔ زنده ننویسید. برای تغییر هر ردیف، symbol تولیدکننده و مصرف‌کننده را با `rg` بررسی کنید.

### کاتالوگ و قیمت

| رکورد | فیلدهای مصرفی | اعتبار و سابقه |
|---|---|---|
| ingredients | id, code, name, category, itemType, recipeCapable, inventoryTracked, procurementEnabled, purchaseUnit, recipeUnit, packageQuantity, lastPurchasePriceToman, wastePercent, lastPurchaseDate, status, notes, sepids؛ `countingUnits[]` اختیاری | مقدار بسته مثبت؛ افت `0 <= x < 100`؛ قیمت نامعلوم با صفر یکی نیست. `lastPurchaseDate` تاریخ شمسی‌ای است که آخرین قیمت برای آن ثبت شده و کنار قیمت در فهرست اقلام و تب به‌روزرسانی قیمت خرید نمایش داده می‌شود؛ در فرم ویرایش قلم، تغییر قیمت تاریخِ دست‌نخورده را به امروز می‌برد. `countingUnits[]`: id پایدار (`CU-0001`)، name، factor (معادل مستقیم یک واحد در `recipeUnit`، مثبت)، active، createdAt/updatedAt؛ بدون زنجیره، بدون حذف (فقط غیرفعال)، نام یکتا پس از نرمال‌سازی و غیرهم‌نام با واحد پایه/خرید. واحد خرید با ضریب `packageQuantity` به‌صورت مشتق و فقط‌خواندنی (`__purchase__`) عرضه می‌شود. نبود فیلد = فقط واحد پایه. پنل جدید همین واحدهای فعال را واحد خرید هم می‌داند: در ردیف فاکتور و سفارش خرید پیشنهاد می‌شوند و `packageQuantity` ردیف = factor؛ در دریافت، ضایعات و شمارش (`InvWrite.unitsOf`) قابل انتخاب‌اند. migration لازم نیست |
| کنترل سفارش قلم | reorderPoint, targetStock, usageLocation, orderOwner | صفر صریح معتبر؛ نبود مقدار با نبود نیاز سفارش یکی نیست؛ `RayoReorder` fallback trackedIngredients دارد |
| menuItems | id, code, name, category, currentPriceToman, customTargetCostPercent, manualCostToman, manualCostEnabled, status, siteStatus, lastPriceChangeAt, unit, notes, sepids | وضعیت سایت از فعال بودن عملیاتی جدا. `lastPriceChangeAt` (ISO) با هر تغییر `currentPriceToman` (فرم آیتم، «اعمال قیمت»، ورود Excel منو) ثبت و زیر قیمت فعلی در فهرست منو و فرم آیتم به شمسی نمایش داده می‌شود؛ مقدار خالی یعنی تاریخ ثبت نشده |
| recipes | id در دادهٔ فعلی، menuItemId, ingredientId, quantity, notes | مقدار خالص در recipeUnit؛ هر رابطه باید معتبر باشد |
| recipeVersions | id, menuItemId, effectiveFrom, lines, createdAt, createdBy, source | خطوط جدید snapshot wastePercent/recipeUnit دارند؛ نسخهٔ قدیمی بدون آن تخمینی است |
| ingredientPriceHistory | id, ingredientId, date, priceToman, source, createdAt؛ فیلدهای اختیاری packageQuantity, purchaseUnit, recipeUnit و ارتباط فاکتور/رسید | واحد قیمت بسته را با unitCost انبار مخلوط نکنید؛ void و منبع قیمت بررسی شوند |
| priceHistory | سابقهٔ قیمت منو؛ menuItemId, itemCode, itemName, oldPriceToman, newPriceToman, changedAt, notes؛ costToman/targetCostPercent در مسیر Excel ثبت نمی‌شوند | تولیدکنندهٔ جاری در فایل 08 مرجع نام دقیق فیلدهای هر مسیر است |

شاهد: فایل‌های 08، 32، 42، 43، 45 و 47 و `qa_standard_preparation_loss.js`. فرمول افت و حفظ تاریخچه در [ضمیمه](STANDARD_PREPARATION_LOSS.md).

### خرید و موجودی

| رکورد | فیلدهای اصلی مشاهده‌شده | وضعیت/الزام |
|---|---|---|
| suppliers | id, code, name؛ گروه، اطلاعات تماس/حساب، orderDays, deliveryDays, deliveryTime, orderOwner، status | نام/شناسه مرجع؛ اطلاعات حساس در payload نمونه نیاید |
| supplierItems | supplierCode, ingredientId, itemCode, itemCodeSnapshot, itemNameSnapshot, lastPurchasePriceToman, deliveryTime, isPrimary | `isPrimary` در برخی داده‌ها رشتهٔ «بله» است؛ boolean فرض نشود |
| purchaseRequests | id, date، supplierId/supplierCode، lines در فرم جدید؛ فیلدهای تخت legacy نیز وجود دارند، status, notes, createdAt/updatedAt | وضعیت سفارش فارسی با فاکتور یکسان نیست؛ فرم‌های 42 و 22 مرجع‌اند |
| purchaseInvoices (افزوده‌های ۱۴۰۵/۰۸/۲۷) | stockMode (`auto`/`new`/`none`)، receiptIds[] | ورودهای انبار ساخته‌شده یا وصل‌شده به فاکتور |
| stockReceipts (افزوده‌های ۱۴۰۵/۰۸/۲۷) | invoiceId، invoiceLink (`created` ساختهٔ فاکتور با `sourceType:'PURCHASE_INVOICE'` / `matched` ورود مستقیم وصل‌شده)، priceBeforeInvoice، linkedAt/By، unlinkedInvoiceId، supplierId | ورود وصل‌شده با لغو فاکتور فقط جدا می‌شود |
| purchaseInvoices | id, supplierId, supplierNameSnapshot, invoiceNumber/number, date, lines, status، paymentStatus، pricingSyncStatus، `hasLineDetails`، totalToman، discount/taxToman/extraCostToman؛ اختیاری از پنل پرسنل: `sellerOutsideList: true`، `sellerName`، `sellerPhone` با `supplierId: ''` برای فروشندهٔ خارج از فهرست | `draft/finalized/void` در مسیر جاری؛ lines دارای ingredientId, quantity, unitPrice و `updateCatalogPrice`؛ **فاکتور سریع**: `lines: []`، `hasLineDetails: false`، `totalToman` مبلغ ورودی، `pricingSyncStatus: 'not-required'`؛ دادهٔ قدیمی شکل‌های دیگر دارد |
| supplierPayments | id/requestId, supplierId, invoiceId اختیاری، direction (payment/receipt)، date, amount, method, paymentLocationId, paymentLocationNameSnapshot, reference, notes، `source` اختیاری (`quickInvoiceForm`)، status/audit | amount در این مسیر تومان؛ reference + محل وجه کلید جلوگیری از ثبت تکراری؛ ابطال نرم |
| supplierDirectDebts | id, supplierId, debtType, date، مبلغ/شرح و snapshot مبنا، status | تولیدکننده `saveDirectDebt` در 42؛ ابطال با دلیل، نه حذف |
| locations | id, code, name, type, section, isActive, notes | تعریف محل در Reset حفظ می‌شود تا FK تنظیمات معتبر بماند |
| stockReceipts | id/requestId/eventKey, ingredientId, locationId, date, quantity (واحد پایه), `entryQuantity/entryUnit/entryUnitFactor/batchId`، unitCostToman/totalPriceToman nullable، invoiceId اختیاری، `sourceType: DIRECT_ENTRY`، referenceNumber، status (`pending/posted/void`)، snapshotها | رسید و حرکت با sourceKey یکتا؛ مقدار/ارزش نامعلوم صفر نمی‌شود؛ قیمت catalog ثابت |
| inventoryMovements | id, ingredientId, type, quantity، مبدأ/مقصد مطابق نوع، date, sourceKey, referenceId, status | ارتباط رسید `sourceKey: receipt:<id>`؛ از دوباره‌شماری جلوگیری شود |
| beverageDailyControls | id, date (یکتا میان رکوردهای غیر void؛ تک‌شعبه/تک‌انبار، کلید دیگری ندارد)، roles{morningCounter,nightCounter,storekeeper} هر کدام `{personnelId,name}` یا null (افراد روز: شمارندهٔ صبح تحویل می‌گیرد، شمارندهٔ شب شمارش نهایی، انباردار از شمارندهٔ شب تحویل می‌گیرد؛ مشترک همهٔ نوشیدنی‌های تاریخ، با انتخاب از پرسنل فعال در فرم مدیر و پرسنل؛ هر تغییر با `changeLog` «تعیین افراد کنترل روزانه نوشابه»)، counters{morning,night} متن قدیمی برگه (فقط خوانده و نمایش داده می‌شود)، lines، status posted/void، source admin/staff، createdBy*، updatedAt/By، revisions (نسخهٔ کامل قدیمی یا `{kind:"line", ingredientId, line, replacedAt, replacedBy, replacedByPersonnelId}`) | هر line یکتا با ingredientId (snapshot نام/کد/واحد). مدل `formulaVersion: "bev-v2"`: morningUpper/morningLower، inflow (ورودی روز = شارژ هر دو یخچال)، nonSale، nonSaleReason (اجباری وقتی nonSale>0)، sales، nightUpper/nightLower، varianceNote؛ تعداد صحیح نامنفی و خالی = null (وارد نشده، هرگز صفر). هویت: morningCountedBy/nightCountedBy `{type, personnelId, name, at}` فقط وقتی شمارش همان مرحله تغییر کند؛ createdBy/updatedBy همان ساختار. فرمول و ادغام مشترک در `window.RayoBeverageControl` (config.js): انتظار شب = (صبح + inflow) − (nonSale + sales)؛ مغایرت روز = انتظار − شب (مثبت = کسری)؛ مغایرت شبانه = صبح − شب همان قلم در روز تقویمی قبل، یعنی مانده‌ای که انباردار آن شب تحویل گرفته (منفی = کاهش؛ مسئول آن انباردار شب قبل است). ترتیب ورود: صبح، ورودی، خروج غیرفروش، شب، فروش (آخر)؛ دو علت در ردیف جدا. گزارش: مغایرت روز و شب جدا و جمع (به عدد: کسری+اضافه، کاهش+افزایش)، نمودار دو خطی و خلاصهٔ ماهانهٔ هر نوشیدنی با روند ۱۲ ماه. ورودی ناقص = «قابل محاسبه نیست». Lineهای قدیمی بدون formulaVersion: جریان = جمع بخش‌های صبح/عصر موجود (همه خالی = null)، شمارش عصر و sheetNumber/notes حفظ و نمایش داده نمی‌شوند، nightTotal/morningTotal احتمالی بدون تقسیم به بالا/پایین. سند موجودی/Ledger نمی‌سازد. اقلام در `settings.beverageControl.itemIds`. هر ذخیره (مدیر و پرسنل) سند زنده را Load، فقط lineهای تغییرکرده را با مقایسهٔ نسخهٔ line بارگذاری‌شده (تعارض = توقف) اعمال، Save و lineها را در سند بازخوانی‌شده تأیید می‌کند. پرسنل (مجوز `beverageControl`، هنگام ذخیره از hr زنده دوباره خوانده می‌شود) lineهای موجود را فقط برای امروز و دیروز تغییر می‌دهد؛ ابطال فقط مدیر |
| stocktakes | id, date, locationId, status, isOpeningBaseline, notes, lines، created/approved audit؛ inventoryScope و baselineBoundary اختیاری | lines: ingredientId, actual و قیمت اختیاری purchasePriceToman/unitCost، `unitEntryDetail` اختیاری و `countParts` اختیاری (اعداد جداگانهٔ چند محل که جمعشان actual است؛ پنل جدید: [{place, quantity, unit, factor, base}]، BL-078)؛ شرح اختیاری است و فقط approved baseline است. شمارش کل: یک سند approved برای هر تاریخ + baselineBoundary؛ ثبت نوبت بعد در همان سند ادغام و در `revisionHistory[]` با `kind: whole-count-merge` و `added/replaced/removed` ثبت می‌شود؛ ابطال = `status: void` با voidReason/voidedAt/voidedBy |
| openingBalances | قلم، محل، تاریخ و مقدار/بها | ساختار legacy معتبر را حفظ؛ از شمارش تأییدشدهٔ جدیدتر عقب‌تر است |
| salesPeriods | id، بازه/تاریخ، کانال/منبع، lines | lines: menuItemId, quantity؛ چندروزه فاقد تفکیک برای forecast کافی نیست |
| settings.dataIssueAcks | [{key: "<نوع>:<شناسه>", note, at, by}] — مواردی از «مشکلات اطلاعات» که مدیر «درست است» زده؛ کلید از نوع و شناسهٔ رکورد ساخته می‌شود | فقط پنهان‌کردن؛ دادهٔ اصلی تغییر نمی‌کند |
| wasteRecords/consumptionRecords | id، تاریخ، محل، قلم/نوع آیتم، مقدار، نوع مصرف/ضایعات، status/review و گزارش‌دهنده؛ `unitEntryDetail` اختیاری. تعویض روغن: `eventType:FRYER_OIL_CHANGE`، `fryerId/fryerName/fryerLiters`، `oilChangeKind` (FULL/TOP_UP)، `liters`، `density`، `quantity`=کیلو؛ ابطال با `status:void` و `voidReason` | pending پرسنلی تا تأیید اثر ندارد؛ مصرف مجاز از ضایعات جدا. اصلاح مقدار در بررسی مدیر، `unitEntryDetail` را به‌عنوان ورود اولیه (`originalQuantity`) نگه می‌دارد |
| settings.cycleCount (inventory) | a, b, c (فاصلهٔ شمارش به روز)، aShare، bShare (٪)، lead، safety، cycle (روز) | از ۱۴۰۵/۰۸/۲۷؛ نبودنش = پیش‌فرض ۲، ۷، ۳۰، ۸۰، ۹۵، ۲، ۲، ۷ |
| dayChecks | id (`DAY-YYYYMMDD`), date (یکتا), closed, none[] (`sepidz`،`snapp`،`bev`،`waste`،`inv`), note, by, at, history[] | از ۱۴۰۵/۰۸/۲۷؛ فقط علامت کامل بودن روز در میز کار، بی‌اثر روی اعداد؛ تغییر، حالت قبلی را در history نگه می‌دارد |
| periodClosures | id, from, to, status, metrics, lines | `closed` snapshot؛ بازهٔ دقیق منطبق از snapshot خوانده می‌شود |

انواع حرکت مصرف‌شده در هسته: PURCHASE_RECEIPT، TRANSFER، RETURN_TO_WAREHOUSE، WASTE، SPILL، EXPIRY، BREAKAGE، MISSING، STAFF_CONSUMPTION، MANAGEMENT_GUEST، TEST_CONSUMPTION، OTHER_AUTHORIZED، FRYER_OIL_CHANGE، TABLE_SERVICE، ADJUSTMENT. مصرف فروش مشتق از رسپی است و حرکت ذخیره‌ای دوم نیست. نام فیلد مبدأ/مقصد و انواع قدیمی را از `RayoInventoryV10` در فایل 32 بخوانید؛ این جدول DDL نهایی نیست.

حالت **تک‌انبار اجباری** است: `RayoInventoryV10.unifiedMode()` همیشه true است و محاسبهٔ کل فقط به مبنای صریح `inventoryScope=RAYO` در stocktakes/openingBalances وصل است. `settings.inventoryControlMode` (در دادهٔ زنده `unified`) فقط حفظ می‌شود. `baselineBoundary=START/END` مرز ابتدای/پایان روز است. محل تاریخی رکورد تبدیل‌شده حفظ می‌شود و شمارش کل تازه locationId خالی دارد. changeLog مقدار قبل/بعد تغییر دامنه و حالت را حفظ می‌کند؛ خطوط گزارش baselineIds و Snapshot دوره scope/controlMode دارند. انتقال داخلی ثبت نمی‌شود و `TRANSFER`های قدیمی در کل صفرند. هر قلم از آخرین شمارش کل خودش ادامه می‌دهد مگر سطح «دقیق» داشته باشد. هیچ مهاجرتی هنگام Load ذخیره نمی‌شود. [قواعد کامل](UNIFIED_INVENTORY_CONTROL.md).

`settings.itemControlLevels`: `{ingredientId: 'LIGHT'|'PRECISE'|'PARKED'}`؛ مقدار نبودن = `LIGHT`. این نسخه هر سطح تغییرکرده را صریح می‌نویسد (نسخهٔ قدیمی panel4 نبودن را `PRECISE` می‌خواند). `settings.countSheet` (اختیاری، فقط چیدمان برگهٔ چاپی شمارش): `{areas:[{id:'BAR'|'KITCHEN'|'STORE', name, locations:[نام محل]}], categoryArea:{نام گروه: areaId}, preparedArea, updatedAt, updatedBy}`؛ روی محاسبهٔ موجودی اثری ندارد؛ رویداد `COUNT_SHEET_LAYOUT_CHANGED`. `settings.lightMaxGapDays` (۷ تا ۷۳۰، پیش‌فرض ۹۰)، `settings.spotAlertPercent` (۵ تا ۵۰۰، پیش‌فرض ۳۰). `spotCounts[]`: id (`SPOT-…`)، date، kind `SPOT_CONSUMABLE`، status `approved`، lines[{ingredientId, actual, itemNameSnapshot, itemCodeSnapshot, unitSnapshot}]، audit. صفرگذاری خطوط `actual: 0, assumedZero: true` به stocktake اضافه می‌کند؛ بازنشانی شمارش‌ها stocktakes/openingBalances را `status: void` می‌کند. رویدادهای changeLog: `ITEM_CONTROL_LEVELS_CHANGED`، `SPOT_COUNT_SAVED`، `SPOT_ALERT_CHANGED`، `INVENTORY_ZERO_FILLED`، `INVENTORY_ZERO_FILL_ROLLED_BACK`، `INVENTORY_COUNTS_RESET`.

**اقلام آماده‌سازی‌شده** (`pricing.preparedItems[]`، اختیاری): id (`PREP-0001`)، name، countUnit، baseOutputQuantity، version، status، stateNote، standardUnitWeight، countingUnits[] و components[{id, ingredientId, quantity, unit, basis:'gross'|'net'}]. ماده با `densityKgPerLiter`/`densityNote` اختیاری تبدیل حجم↔وزن می‌شود. شمارش گروهی و شمارش کل رایو، `stocktakes[].preparedLines[]` (Snapshot نسخه، ضریب و سهم هر ماده) و در خطوط مواد `directActual`/`preparedActual`/`preparedContributions` ثبت می‌کند؛ `actual` جمع هر دو است و سند تولید یا گردش اضافه ساخته نمی‌شود. تابع مشترک: `RayoIngredientMath.preparedItemConversion`.

**ورود چندواحدی** (`unitEntryDetail` روی stockReceipts، خطوط stocktakes و wasteRecords/consumptionRecords): `{mode:'multi', itemId, baseUnit, total, rows:[{unitId, unitName, factor, quantity, lineTotal}], factorsSource:'catalog'|'document', enteredAt}`. فقط Snapshot نمایشی/سابقه است؛ `quantity`/`actual` همان مقدار نهایی پایه است و تنها همان وارد محاسبه موجودی می‌شود. فقط وقتی ذخیره می‌شود که با قلم و مقدار نهایی همان ورودی تطابق داشته باشد. تابع مشترک: `RayoIngredientMath.convertCountingEntry` (فایل 08)؛ ابزار ورود: `RayoInventoryV10.openCountingUnitsEntry` (فایل 32).

`stockReceipts[].isArchived` اختیاری، نبود آن false است. افزودنی‌های ابطال: `statusBeforeVoid`، `voidKind` (`edit` برای ابطالِ ویرایش)، `voidHistory[]` (voidReason/voidedAt/voidedBy/restoredAt/restoredBy پس از بازگردانی). `inventory.changeLog[].before` نسخهٔ رکورد پیش از ابطال/ویرایش/آرشیو/بازگردانی ورود و بررسی پرتی است. `stocktakes[].varianceCheckedAt` زمان آخرین بازبینی خودکار مغایرت. voidReason/voidedAt/voidedBy و archivedAt/archivedBy/unarchivedAt/unarchivedBy سابقه‌اند. آرشیو، ابطال را برنمی‌گرداند. [قواعد دقیق رسید و شمارش](INVENTORY_RECEIPT_UI.md).

`operationalConsumptionProfiles`: id, ingredientId, locationId, active, unit, fixedQuantity, fixedDays, activityQuantity, activityBase, driver, menuItemIds, effectiveFrom, note, createdAt/By, updatedAt/By. driver فقط SOLD_ITEMS/SELECTED_ITEMS؛ ویرایش نسخهٔ افزایشی می‌سازد. settings شامل operationalForecastDays، operationalWarningDays و operationalCountMaxAgeDays است. [قرارداد کامل و نامشخص‌بودن داده](OPERATIONAL_CONSUMPTION_FORECAST.md).

### منابع انسانی

`personnel`: id, name, mainPosition, backupPosition, nationality, insurance, startDate, phone, employmentType, status, section، hourlyRate/قرارداد ثابت، transportMonthly, fixedAllowance, monthlyCredit, mealCredit, gradeId, experienceMonths, salaryProfile, personnelGroup, kitchenRank, subSection، فیلدهای بانکی، username, userPassword, userAccess. نام فیلدهای حساب را بدون مقادیر در فرم 23 و patchهای 05–07 بررسی کنید. رمز خام در معماری جاری وجود دارد؛ در مهاجرت نباید به‌عنوان مدل امنیتی هدف تکرار شود.

`staffingRequirements`: id, dayIndex, shift, section, subSection, position, requiredCount, active. ترکیب قدیمی ناسازگار حفظ و علامت‌گذاری می‌شود. برنامهٔ هفتگی/ماهانه دارای assignmentهای تو‌در‌توست؛ schema flat ساختگی جای آن نگذارید. `shiftRecords`، تعدیلات، تأخیر، پرداخت، مصرف و مرخصی به personnelId و دوره/تاریخ وصل‌اند. فرم‌های 00–03 و 41 مرجع اجزای واقعی‌اند.

`tipGroups`: id, receiveDate, totalAmount، نوع/گروه/شرکت‌کننده و وزن‌ها، status، مقادیر تسویهٔ legacy. سهم هر نفر از گروه دقیق است؛ فقط جمع ماهانهٔ انعام هر نفر (کارکرد/حقوق، پروفایل، گزارش، «انعام من»، تسویهٔ ماهانه) به پایینِ `settings.tipShareRoundingStep` (پیش‌فرض ۵۰۰۰ تومان؛ ۰ = بدون گرد) گرد می‌شود (`tipRoundMonthly`). `shareRoundingStep` فقط در گروه‌های ثبت‌شده در دورهٔ گردکردن سهم وجود دارد و دیگر نوشته نمی‌شود؛ سهمی از چنین گروهی که به تسویه لینک شده، `entitlementToman` همان تسویه را نگه می‌دارد. `payments[].tipAllocations` شامل tipGroupId و paidAmount است؛ `tipSettlement` این پرداخت را از حقوق جدا می‌کند. تسویهٔ قدیمی فاقد لینک از روی نام یا مبلغ حدس زده نمی‌شود. شاهد: `effectiveSettled`، فایل 37 و QA انعام.

`salaryModel` ضرایب و پایه‌های سالانه و draft دارد؛ `payrollClosures` snapshot دوره و ردیف‌های حقوق را نگه می‌دارد. پروتکل/چک‌لیست/تخلف/رزرو/مساعده extensionهای HR هستند. نبود نمونهٔ پر در Seed، نبود قابلیت را اثبات نمی‌کند.

`attendanceLogs` (ریز کارکرد دستگاه، یک رکورد فعال برای هر نفر-ماه): id (`ATTL-####`)، personnelId، year، month، deviceKey، deviceName، days[] {date شمسی `YYYY/MM/DD`، pairs[] {in، out به‌صورت `HH:MM`}، minutes، incomplete}، totalMinutes، status (`active`/`replaced`)، replacedAt/replacedBy، source {fileName، format، importedAt، importedBy}. ورود دوباره رکورد قبلی را `replaced` می‌کند و حذف نمی‌کند. ورود با گزینهٔ مدیر `monthlyAdjustments[].hoursOverride` را از جمع کارکرد پر می‌کند و `hoursFromAttendanceLog=true` می‌گذارد. `attendanceCorrections` (درخواست اصلاح از پنل پرسنل): id (`ATTC-#####`)، personnelId، date، year، month، currentPairs/currentMinutes (snapshot ثبت دستگاه هنگام درخواست)، requestedIn، requestedOut، employeeNote، status (`در انتظار`/`تاییدشده`/`ردشده`)، managerNote، approvedIn، approvedOut، reviewedAt، reviewedBy، createdAt. خلاصهٔ ماه (`RayoAttendance.summary` در 18) درخواست تأییدشده را جای ثبت دستگاه همان روز می‌گذارد. Backend DTO تغییری ندارد؛ هر دو آرایه مثل advanceRequests فیلد ناشناختهٔ سند hr هستند و در MODULE_FIELDS نیامده‌اند.

**ماژول `attendance` (حضور و غیاب مبتنی بر تردد؛ فاز ۱ از ۴)** — سند جدا (`attendance-data.json` در Controller؛ نیازمند استقرار Backend). بدون استقرار، Load خطای 400 `unknown_module` و پیش از مقداردهی 404 می‌دهد؛ صفحه‌ها فقط پیام راهنما نشان می‌دهند و چیزی نمی‌نویسند. مقداردهی اولیه فقط از «مدیریت اطلاعات و بکاپ ← بارگذاری اطلاعات اولیه» با `seed/attendance-data.seed.json` (فقط تنظیمات پیش‌فرض، بدون رکورد). در Reset/Restore جداول (39) نیست؛ بکاپ کامل (38) اگر ماژول هنوز روی سرور ساخته نشده باشد آن را در `notCreatedModules` manifest می‌آورد.
- `settings` (تنها مرجع قوانین؛ در کد و MODULE_DEFAULTS مقدار پیش‌فرض ندارد): businessDayCutoff، standardRestMin، windows {morning, midday, night → from/to `HH:MM`}، toleranceMode (`full`/`excess`)، earlyArrivalCountsAsOvertime، overtimeRequiresApproval، sameTypeMergeWindowMin، oppositeTypeMergeWindowMin، restFillMode (`standard`/`worst_case`)، weekly[7] {weekday ۰=شنبه…۶=جمعه، morningArrival، opening، morningLateToleranceMin، morningEnd، eveningStart، eveningLateToleranceMin، eveningEnd}. اعتبارسنجی: `RayoAttendanceCore.validateSettings` (پوشش ۲۴ساعته بدون هم‌پوشانی، مرز روز کاری = پایان بازهٔ شب، ساعت هر روز داخل بازهٔ مربوط).
- `punches` (خام و تغییرناپذیر): id (`ATP-#######`)، personnelId، code (کد فایل)، date (تاریخ تقویمی شمسی)، time (`HH:MM:SS` به وقت تهران)، ts (ISO با offset)، businessDate (ترددِ پیش از مرز روز کاری = روز قبل)، type (`in`/`out`)، method، deviceCode، batchId، row. یکتا بر اساس personnelId + date + time؛ ورود دوباره یا هم‌پوشان تکراری نمی‌سازد و رکورد موجود را تغییر نمی‌دهد.
- `importBatches`: id (`ATB-#####`)، fileName، adapter، sheetName، importedAt/By، rowsRead، newCount، duplicateCount، unmappedCount، rejected[] {row, code, reason}، ignored، dateRange، businessRange، affectedDays[] {personnelId, businessDate} (فقط اطلاع؛ روزها ذخیره نمی‌شوند و هنگام خواندن محاسبه می‌شوند).
- `overrides` (لایهٔ اصلاح مدیر، یک رکورد برای هر personnelId + businessDate؛ UI در فاز ۳): deletedPunchIds[]، addedPunches[] {id, time `HH:MM`, type}، slots {s1..s4: `HH:MM` یا `''` برای پاک‌کردن}، status (`present`/`absent`/`leave_entitled`/`leave_sick`/`off`)، note، overtime {decision `approve`/`partial`/`reject`، minutes، note}، isArchived. ترددهای خام هرگز تغییر نمی‌کنند.
- **روز حضور ذخیره نمی‌شود**: `RayoAttendanceCore.computeDay` (و `computeMonth` برای همهٔ روزهای ماه) آن را هنگام خواندن از punches + override + settings می‌سازد. قواعد: ساعت‌ها روی محور روز کاری به دقیقه (ثانیه حذف؛ بعد از نیمه‌شب +۲۴ ساعت)؛ ادغام هم‌نوع داخل sameTypeMergeWindowMin (زودترین ورود/دیرترین خروج) و متضاد داخل oppositeTypeMergeWindowMin (نوع نامشخص در ساعت زودتر)؛ بازه تعیین‌کنندهٔ جایگاه است (صبح S1، شب S4، میانه S2/S3 و دکمه فقط برای یک تردد میانه)؛ جدول تشخیص شیفت و تکمیل بدبینانه/قانون استراحت طبق `SHIFT_TABLE`؛ تأخیر از حضور الزامی (tolerance کامل/مازاد)، تعجیل/اضافه‌کار از پایان شیفت همان روز هفتهٔ روز کاری، کسر کار = تأخیر + تعجیل + استراحت بیش از استاندارد؛ اضافه‌کار تا تصمیم مدیر «در انتظار» است و فقط تأییدشده در جمع می‌آید. خروجی: shift، status، slots {time, nextDay, minute, source: actual/merged/worst_case/rest_rule/manual}، workedMorning/Evening/worked، required، late، earlyExit، restMinutes/restKnown، restOverrun، deficit، overtime {raw, pending, approved, status}، flags {hasAutoFill, needsReview, hasPendingOvertime, manuallyEdited}، explanations[] (متن فارسی برای پرسنل)، expectedShift (فعلاً null برای برنامهٔ شیفت آینده).
- ثبت override فقط با «ذخیره»ی ماه در کارکرد ماهانه: نسخهٔ قبلی `isArchived` (archivedAt/By) می‌شود و نسخهٔ جدید با id (`ATO-######`)، createdAt/By و `replaces` ساخته می‌شود؛ «بازگشت به محاسبه» فقط آرشیو می‌کند. اگر override روزی پس از شروع ویرایش در سرور عوض شده باشد ذخیره رد می‌شود.
- `monthSaves` (snapshot نتیجهٔ ماه هر پرسنل): id (`ATM-#####`)، personnelId، year، month، status (`active`/`superseded` با supersededAt/By)، savedAt/By، settingsSource (`current`/`frozen`)، settings (کپی تنظیماتی که با آن محاسبه شد)، days[] (خروجی فشردهٔ computeDay: ساعت‌ها و منبع، ارقام، overtime، flags، متن توضیح‌ها). ماهِ ذخیره‌شده با همان تنظیمات خوانده و دوباره ذخیره می‌شود مگر مدیر «محاسبه با تنظیمات فعلی» را بزند؛ تفاوت نتیجهٔ زنده با snapshot (مثلاً تردد دیرتر واردشده) «تغییر پس از ذخیره» نشان داده می‌شود. گزارش ماهانه (`monthReport`/`monthTotals`) از snapshot می‌خواند و برای ماه ذخیره‌نشده پیش‌نمایش زندهٔ برچسب‌دار می‌دهد. جمع‌ها: کارکرد، موظف، تأخیر، تعجیل، کسر کار، اضافه‌کار تأییدشده و در انتظار، خالص = اضافه‌کار تأییدشده − کسر کار، تعداد شیفت (فقط روزهای «حاضر»؛ دوشیفت = ۲)، روزهای حضور/تک‌شیفت/دوشیفت/غیبت/مرخصی استحقاقی/استعلاجی/آف/تعیین‌نشده (تا امروز)، روزهای تکمیل خودکار و اصلاح مدیر (تأیید اضافه‌کار اصلاح روز شمرده نمی‌شود).
- `auditLog` (چه کسی/چه چیزی/قدیم → جدید/کی): `kind:'settings'` با changes[] {path, old, new}؛ `kind:'day'` با action (`create`/`edit`/`reset`)، personnelId، businessDate، changes[] {field, old, new}؛ `kind:'monthSave'` با saveId، supersedes، changedDays، settingsSource.
- **پنل جدید (مرحلهٔ ۴):** تنها منبع حضور و غیاب همین ماژول است (خروجی دستگاه تشخیص چهره). اصلاح روز همان لحظه ذخیره می‌شود (override با `source` اختیاری، مثلاً `correction:ATTC-#####` برای درخواست پرسنل)؛ «انتقال به حقوق» ماهِ ثابت‌شده را در `hr.monthlyAdjustments` می‌نویسد (`hoursOverride`، `overtimeHours`، `undertimeHours` فقط حقوق ثابت، `attendanceLateMinutes`، `delaySource:'attendance'`، `delayDisplayOnly:true`، `hoursFromAttendance:true`، `attendanceSaveId`، `attendanceAppliedAt/By`) و جریمهٔ اختیاری تأخیر را `penaltiesRewards` پیش‌نویس با `source:'attendance-late'`. پنل پرسنل (js/22) «کارکرد ماه من» را از `monthSaves` فعال یا پیش‌نمایش زندهٔ همین ماژول می‌سازد و `attendanceCorrections[].currentPairs` را از ترددهای واقعی (نه تکمیل خودکار) می‌گیرد؛ درخواست تأییدشده `appliedTo:'attendance'` می‌گیرد. `hr.attendanceLogs` (ریز کارکرد قدیمی) دیگر نوشته یا خوانده نمی‌شود.
- **شیفت‌پلن پنل جدید (مرحلهٔ ۵):** `hr.monthlyPlans[]` با فیلدهای تازهٔ اختیاری `status` (`draft` | `published`)، publishedAt/By، unpublishedAt/By، updatedBy؛ نبودِ status یعنی منتشرشده (سازگار با برنامه‌های قدیمی). پنل پرسنل (js/22 flattenShifts) و چک‌لیست (js/29 shiftRows) برنامهٔ `draft` را نمی‌خوانند. `hr.holidays[]`: id (`HOL-#####`)، date، title، active (غیرفعال به جای حذف). `staffingRequirements` صفرشده `active:false` می‌شود.
- کد پرسنلی دستگاه روی پروندهٔ پرسنل: `hr.personnel[].attendanceCode` (یکتا؛ فقط پس از تصمیم صریح مدیر در پیش‌نمایش ورود). نگاشت قدیمی `settings.attendanceDeviceMap` فقط پیشنهاد می‌دهد.
- هر ذخیره: Load تازهٔ سند، اعمال تغییر، Save با تأیید سرور؛ تنظیماتی که پس از باز شدن صفحه توسط کاربر دیگری عوض شده باشد رد می‌شود.

### صندوق، وجوه و مالی

`cashreport.reports`: id, date, cashierId، نام تاریخی صندوقدار، مبالغ فروش/خالص/کارتخوان/کارت‌به‌کارت/نقد/انعام، `taxAmount` و `debtorAmount` اختیاری سپیدز (نبودن = ۰)، otherTransactions، managementReviewStatus/managementNote/reviewedAt/reviewedBy و snapshot مقصد. نام دقیق همهٔ کانال‌های مبلغ از `crReadAdminForm` و `RayoCashVariance` استخراج شود؛ واحد همهٔ مبالغ خام این فرم ریال است.
فرم پرسنل (`22::saveCash`)، فرم ادمین و صفحهٔ صندوقدار هر سه یک رکورد را با `mutateRecord` در `reports` درج/ویرایش می‌کنند؛ پرسنل فقط گزارش خودش را تا پیش از بررسی مدیر (`managementReviewStatus` خالی و `managerReview`=«بررسی نشده») ویرایش می‌کند. کارت‌به‌کارت و نقد چندردیفی‌اند: `cardToCardItems[]` {id, amount, accountId, accountNameSnapshot, ownerIdSnapshot, ownerNameSnapshot} و `cashItems[]` {id, amount, recipientId, recipientNameSnapshot}؛ `cardToCard`/`cash` جمع ردیف‌هاست و فیلدهای تک‌مقصدی قدیمی فقط وقتی همهٔ ردیف‌ها یک مقصد دارند پر می‌شوند. گزارش قدیمی بدون آرایه با `RayoCashDestinations.itemsOf` یک ردیف `legacy` خوانده می‌شود (بدون مهاجرت). انواع «سایر دریافت/پرداخت» از `RayoCashTypes` (config) با `settings.otherTransactionTypeOverrides/otherTransactionTypesCustom`. عملیات `crCommit` ادمین (صندوقدار، تسویهٔ طلب، انواع) سند کامل تازه را Load و فقط همان تغییر را Save می‌کند.

`transferAccounts`: id, name, status, notes و ownerRecipientId/bankName/cardNumber اختیاری. `cashRecipients`: اشخاص مرجع با شناسه/نام/وضعیت. reports دارای cardToCardOwnerIdSnapshot/cardToCardOwnerNameSnapshot و snapshot حساب/تحویل‌گیرنده‌اند. مالک صریح خالی نباید به مالک جدید نسبت داده شود.

`finance.entries` در مسیر وجوه: id, date, type, entryType, accountKey, custodyKind, amountToman، شناسه و نام حساب/تحویل‌گیرنده، snapshot مالک، title/notes و audit. `type=openingBalance` و `entryType=opening` ماندهٔ جایگزین تا تاریخ مبناست و در درآمد/هزینه ماه وارد نمی‌شود. ویرایش سابقه‌دار و ابطال با علت انجام می‌شود. [جزئیات معنایی](CASH_CUSTODY_AND_DESTINATIONS.md).

هزینه در سود و زیان (مدیریتی، تعهدی): `type=expense` اختیاری `expenseMonth` (YYYY/MM؛ نبودش = ماه `date`)، `spreadMonths` (پیش‌فرض ۱؛ مبلغ مساوی روی ماه‌ها تقسیم می‌شود) و `paymentStatus` (paid/unpaid) دارد. هزینهٔ `unpaid` حساب ندارد، گردش وجه نمی‌سازد و یک `obligations` payable با `sourceExpenseId` می‌سازد (`linkedObligationId` روی entry)؛ پرداخت آن فقط تسویهٔ همان بدهی است و آن بدهی فقط از خود هزینه ویرایش/ابطال می‌شود. مالیات: `type=taxReserve` (از `accountId` به `targetAccountId` = `settings.taxReserveAccountId`) و `type=taxPayment` فقط گردش وجه‌اند و income/expense نیستند؛ مالیات تعلق‌گرفته از `settings.taxStartMonth` (پیش‌فرض 1405/07) با درصدهای فروش محاسبه می‌شود (`RayoFinanceLedger.taxStatus`). QA: `qa_finance_accrual_tax.js`.

`finance.costForecast` (تب «پیش‌بینی هزینه ماه»): `fixedLines[{key, label, amount, category}]` (برآورد هزینه‌های ثابت؛ پیش‌فرض اجاره، آب، برق، گاز، تبلیغات، تلفن با مبلغ صفر)، `hrCategories{hrFood, hrInsurance}` (نام دستهٔ هزینهٔ واقعی)، `months[{year, month, forecast{lines[{key,label,amount,group}], total, hrPeople, savedAt, savedBy}, previousForecasts[≤10], actuals{key: amount}, notes, updatedAt}]`. پیش‌بینی نیروی انسانی از `hrForecastMonth` (00) روی سند HR ساخته می‌شود؛ «ثبت پیش‌بینی» آن را ثابت می‌کند. هزینهٔ واقعی خودکار از سند قطعی حقوق (`payrollClosures`) و هزینه‌های «سایر پرداخت‌ها» با دستهٔ هم‌نام (همان قاعدهٔ ماه/تقسیم P&L) می‌آید و هر ردیف دستی قابل جایگزینی است. ساختار پیش‌فرض فقط در حافظه ساخته می‌شود و با اولین Save صریح مالی ذخیره می‌شود.

`inventory.purchaseInvoices` و `inventory.supplierPayments` با `supplierId: 'MISC'` = فروشندهٔ متفرقه؛ نام در `supplierNameSnapshot` (پرداخت‌ها از این نسخه `supplierNameSnapshot` دارند).

`pricing.lists.itemTypeLabels` {نوع: نام}، `pricing.lists.ingredientGroupTypes` {گروه: نوع پیش‌فرض}، `pricing.lists.catalogStructureVersion: 'standard-1'` بعد از اعمال ساختار استاندارد کاتالوگ.

`personnel.lists` بعد از ساختار استاندارد: `sectionGroups` (سکشن ← گروه)، `managementPositions`، `hallPositions`، `kitchenPositions`، `servicePositions`، `sections`، `kitchenRanks`، `structureVersion: 'standard-1'`. گروه `مدیریت` در `personnel[].personnelGroup`.

`finance.cashBoxCounts` (صندوق نقدی): id `CBC-NNNNN`، accountKey، date، countedToman، expectedToman، diffToman، note، status (active/void)، voidReason، createdAt/By. `finance.settings.cashBoxKey`: کلید حساب صندوق (`payment:ID`، `cash:ID` یا `account:ID`).
`finance.settings.accountAliases` (BL-067، اختیاری): {کلید نام دوم: کلید حساب اصلی}، مثلاً `{"payment:PAYLOC-0006":"account:CACCT-…"}`. `finance.settings.posAccountKey`: `account:ID` یا `payment:ID`. کلید کارت تنخواه در گردش حساب‌ها: `petty:PCC-NNN`.
`finance.pettyCash.cards[]` فیلدهای افزوده: accountKeys[] (حساب‌های مجاز؛ خالی = همه)، updatedAt/By، changes[{at، by، before{فیلدهای تغییرکرده}}]. `finance.pettyCash.topups[]`: direction (`out` = برگشت از کارت؛ نبود = شارژ)، accountKey، accountName. `pettyCash.closes[]`: returned، purchases (خرید با کارت از محل پرداخت یکی‌شده با کارت).

`finance.obligations`: id، direction (payable/receivable)، partySource/partyId، title، category، amountToman، date، dueDate، entryType (normal/opening)، period، reference، description، status/audit. `settlements`: id, requestId, reference, accountKey, obligationId, direction, date, amountToman, method, notes, status/audit. تسویه روی گردش وجه اثر دارد اما income/expense نیست. `checks`: id, obligationId, type, number, bank, amountToman, issueDate, dueDate, partySource, partyId, status, notes, createdAt. pending چک تسویه نیست؛ `calcObligation` مانده و بخش بدون پوشش را محاسبه می‌کند. این مدل double-entry ledger رسمی نیست.

`hr.lists.equipmentTypes` (اختیاری): فهرست وسایل تحویلی به پرسنل که مالک تعریف می‌کند؛ تا وقتی ذخیره نشده فهرست ثابت ده‌تایی قبلی به کار می‌رود. وسیلهٔ ثبت‌شده در `personnel[].accommodation.equipment` با حذف از فهرست پاک نمی‌شود.

`hr.personnel[].salaryContract.weeklyShifts` (اختیاری): شیفت قرارداد در هفته (۰ تا ۲۱)؛ جزو توافق حقوق است و با «از ماه» در `salaryHistory` می‌ماند.

`hr.settings.defaultMonthlyCredit`: اعتبار ماهانهٔ پیش‌فرض استفاده از منو (تومان؛ صفر = بدون اعتبار). `hr.personnel[].monthlyCredit`: اعتبار ویژهٔ آن نفر (صفر یا خالی = پیش‌فرض). ردیف‌های `payrollClosures[].rows[]` موتور v2 از ۱۴۰۵/۰۸/۲۲ دو فیلد `menuCredit` و `menuExcess` هم دارند.

`hr.personnel[].salaryHistory[]` (اختیاری): {effectiveYear، effectiveMonth (0/0 = از ابتدا)، terms {salaryContract، hourlyRate، transportMonthly، noTransport، fixedAllowance، monthlyCredit، mealCredit، menuCreditDiscountPercent، staffMealMode، salaryProfile {mealPerShift، returnAid}}، savedAt، savedBy، note}. اولین ذخیره با ماه اعمال، توافق قبلی را سطر «از ابتدا» نگه می‌دارد. نبودن آرایه = رفتار قبلی؛ migration لازم نیست؛ Rollback: حذف آرایه (فیلدهای سطح پرونده = آخرین توافق). `hr.settings.payrollStartYear` / `payrollStartMonth` (عدد؛ 0 یا خالی = تعیین نشده): شروع رسمی؛ `calcPayrollLive` مانده ماه قبل از آن را منتقل نمی‌کند و `payrollRowsForPeriod`/`monthMetrics` برای آن ماه‌ها خالی/صفرند. `hr.preStartArchives[]` (اختیاری): {id `PSA-#####`، archivedAt، archivedBy، startYear، startMonth، records {نام مجموعه: [رکوردهای کامل]}، restoredAt} — حذف نرم مدیر اصلی برای monthlyAdjustments، payments، penaltiesRewards، delays، consumptions، shiftRecords، payrollClosures و monthlySettlements قبل از ماه شروع؛ بازگرداندن رکوردها را با همان id برمی‌گرداند. migration لازم نیست؛ Rollback: صفر کردن دو فیلد تاریخ و «بازگرداندن آخرین حذف». `hr.monthlyAdjustments` فیلدهای اختیاری تأخیر دارد: `delaySource` (`attendance`/`manual`؛ نبودن = `manual`، رفتار قبلی)، `attendanceLateMinutes` (کپی جمع تأخیر `monthSaves` فعال حضور و غیاب هنگام ذخیرهٔ فرم کارکرد؛ فقط وقتی منبع `attendance` است) و `delayDisplayOnly` (true = تأخیر فقط در فیش، بدون کسر). محاسبهٔ حقوق ماژول `attendance` را زنده نمی‌خواند؛ پس از ذخیرهٔ دوبارهٔ ماه در حضور و غیاب، مقدار با بازکردن و ذخیرهٔ فرم کارکرد به‌روز می‌شود. migration لازم نیست. همچنین می‌تواند `openingBalanceToman`, `openingBaselineDate`, `openingBalanceMode=replacePreviousBalance`, `openingNote` داشته باشد. تاریخ مبنا باید روز اول سال/ماه انتخاب‌شده باشد؛ این مبلغ جای مانده قبل پرسنل می‌نشیند و هزینه حقوق دوره نیست. `hr.payments` برای تسویه دارای `accountKey`, `tracking`, `sourcePayrollClosureId`, `sourceKey` و status/audit است؛ پرداخت پس از قطعی‌شدن نیز مانده Snapshot را کم می‌کند ولی هزینه را دوباره نمی‌سازد. **پنل جدید (حقوق، مرحلهٔ ۶):** `settings.paymentReasons[]` {title، kind: `advance`|`salary`|`tip`|`other`، active} و `settings.payrollItemTypes[]` {title، kind: `addition`|`deduction`، active} (نبودن = پیش‌فرض‌ها: مساعده، تسویه حقوق، علی‌الحساب حقوق، پاداش، پرداخت انعام / جریمه، کسر تأخیر، پاداش؛ «تشویقی» قدیمی = پاداش)، `settings.menuDiscountPercentManagers` (درصد تخفیف منو بخش «مدیریت»؛ پرسنل از `menuCreditDiscountPercent`)، `settings.advanceWarnPercent` (هشدار مساعده). ذخیرهٔ تنظیمات `lists.paymentTypes`، `lists.penaltyRewardTypes` و `lists.paymentMethods` را با عنوان‌های فعال یکی می‌کند. `monthlyAdjustments` از پنل جدید: hoursOverride (ساعت کل پرسنل ساعتی)، overtimeHours، undertimeHours، menuUsed، otherPayment/otherPaymentNote، otherDeduction/otherDeductionNote، notes، updatedAt/By؛ تغییر دستی روی انتقال حضور و غیاب `hoursFromAttendance=false` و `manualOverAttendance=true` می‌گذارد. `penaltiesRewards[].lateFrom` (ماه تاریخ، وقتی آن ماه قطعی بوده و ثبت به اولین ماه باز رفته). `salaryContract` ثابت: monthlyShifts، hoursPerShift، monthlyHours و approximateHourly = حقوق ÷ (شیفت × ساعت). پنل جدید `transportMonthly`، `fixedAllowance`، `monthlyCredit`، `mealCredit`، بیمه و `openingBalance*` را در حقوق نمی‌خواند (داده دست نمی‌خورد). migration لازم نیست؛ Rollback: حذف دو آرایهٔ تنظیمات. پرداخت از پنل جدید (`payments`): id `PAY-#####`، date، salaryYear/salaryMonth (عدد؛ مساعده/انعام/سایر = ماهِ تاریخ)، personnelId، type (عنوان علت)، `reasonKind`، amount (تومان)، method، accountKey (`account:CACCT-…` یا `payment:PAYLOC-…`)، tracking، notes، registeredBy/createdBy (کاربر واردشده)، sourceKey، `finalSettlement` (تسویهٔ پایان همکاری در ماه جاری)، `bonusItemId` (ردیف پاداش همراه در `penaltiesRewards` با `source: payment`)؛ ابطال: status `void`، voidReason، voidedAt، voidedBy. `advanceRequests` دیگر از پنل پرسنل نوشته نمی‌شود (دادهٔ قبلی دست نمی‌خورد). انعام در پنل جدید و «انعام‌های من» پنل پرسنل: مانده = سهم‌های `tipGroups` از ماه شروع − پرداخت‌های نوع «انعام»؛ `tipGroups[].settledAmount`/`settlementDate`/وضعیت تسویهٔ گروه دیگر نوشته نمی‌شود (دادهٔ قبلی دست نمی‌خورد)؛ ابطال ثبت: status `ابطال‌شده`، voidReason، voidedAt، voidedBy. مالی در پنل جدید: `finance.settings.posAccountKey` (حساب بانکی همهٔ کارتخوان‌ها، `account:CACCT-…`)؛ `finance.entries` نوع `transfer` {id `FIN-#####`، date، fromKey، toKey، fromName، toName، amountToman، notes، status} و نوع `openingBalance` {accountKey، date، amountToman، entryType opening، notes، status}؛ سند پرداخت‌شده از «نقد نزد» شخص `cashRecipientId` و `cashRecipientNameSnapshot` هم دارد؛ `finance.staffMeals[]` {id `SML-#####`، date، portions (عدد صحیح)، suggested، notes، status active|void، history[{portions، notes، at، by}]، createdAt/By، updatedAt/By}؛ `pricing.ingredientPriceHistory[].source` می‌تواند `manual-bulk` باشد («آخرین قیمت‌ها»)؛ `finance.settings.vatIncludedInSales` (true = مبلغ فروش شامل ارزش افزوده)، `performanceTaxPercent` در پنل جدید «ذخیرهٔ مالیات عملکرد» (۲٫۵) است؛ سند هزینه `accountKey` (`account:`/`cash:`/`payment:`) هم دارد؛ ابطال سند، بدهی، پرداخت و چک: status `void`، voidReason، voidedAt، voidedBy؛ چک برگشتی: returnReason، returnedAt، returnedBy و ابطال پرداخت پاس‌شده‌اش. قطعی کردن در پنل جدید: `payrollClosures[]` {id `PCL-#####`، year، month، engine `v2`، version، active، finalizedAt، finalizedBy، note، totals {people، net، paidAtClose، balanceAtClose}، warnings[]، rows[] {personnelId، personnelName، contract، days، monthDays، hours، overtimeHours، undertimeHours، menuUsed، menuPercent، lines[] {k، l، v، sub}، base، overtime، undertime، additions، deductions، menu، net، و برای پنل فعلی netToman، advance، paid، unpaid، previousBalance=0، tips=0، tipsSettled=0، monthSettled=0، status}}؛ بازگشایی: active false، reopenedAt، reopenedBy، reopenReason. migration لازم نیست.

### اموال، نظرسنجی، ممیزی و خطا

`assets.assets`: id, itemId, trackingMode, assetTag, name, category, location, unit, brand, model, serialNumber, purchaseDate, purchaseCost, baseUnitPriceToman, pricingGroup, annualDepreciationRate, valuationQuantity, aggregateRecord, warrantyUntil, nextServiceDate, initialQuantity, minimumRequired, status, notes, createdAt/updatedAt, isArchived و metadata منشأ. تعمیر، تراکنش تعداد، count و incident به دارایی وصل‌اند؛ فایل 12 مالک schema عملی است. فیلدهای ناشناختهٔ هر رکورد در normalize حفظ می‌شوند. quantityTransactions و counts فیلد `status: posted|void` (با voidReason/voidedAt/voidedBy) دارند؛ void در موجودی اثر ندارد و حذف فیزیکی نمی‌شود. counts شمارش گروهی `countBatchId` دارند. `settings.weeklyCountCategory` گروه اقلام سرو داشبورد است (پیش‌فرض «ظروف و سرو»).
اقلام `trackingMode=quantity` فیلد اختیاری `periodicCount` دارند؛ نبود آن یعنی true (رفتار قبلی). فقط اقلام با periodicCount≠false در شمارش سریع هفتگی و فرم چاپی می‌آیند؛ بقیه با شمارش موردی همان قلم شمارش می‌شوند. پنل `purchase` همان ثبت گروهی رویداد با نوع پیش‌فرض «افزایش موجودی» است.

`hr.checklistTemplates[]` در حالت `section` فیلد `positions[]` دارد: چک‌لیست برای هر پرسنل فعالی که پوزیشن اصلی (`mainPosition`) یا پوزیشن شیفت آن روز او در این فهرست باشد نمایش داده می‌شود (`29::templateAppliesTo` و `22::checklistTemplateApplies`). `responsiblePersonnelIds` فقط برای قالب‌های قدیمی و اختیاری حفظ شده است. ورود گروهی CSV/JSON فقط قالب جدید می‌سازد و نام تکراری را نادیده می‌گیرد (`importSource: bulk`).

ارزش‌گذاری جاری در `amAssetValuation`: قیمت مبنا از `valuationBaseUnitPriceToman` سپس `baseUnitPriceToman` سپس `purchaseCost`؛ نسبت ارز از `settings.currentExchangeRateToman / settings.baseExchangeRateToman`؛ ضریب استهلاک `max(0, 1 - rate × elapsedFullYears)` از `settings.valuationBaseDate`. نرخ به ترتیب override معتبر `annualDepreciationRate`، گروه در `settings.depreciationRates`، `sourceAnnualDepreciationRate` و در نهایت ۰٫۱۰ است. مقدار دارایی تعدادی از `amCurrentQuantity` و دارایی شماره‌دار/تجمیعی از `amValuationQty` می‌آید. ارزش واحد و سپس کل گرد می‌شوند؛ قیمت تاریخی با تغییر ارز بازنویسی نمی‌شود. fallback کد برای ارز مبنا ۱۹۰٬۰۰۰ تومان و تاریخ مبنا `1405/05/20` است؛ این‌ها نرخ بازار یا الزام دادهٔ زنده نیستند. اعداد ۹۴٬۰۰۰/۱۸۸٬۰۰۰ و «یک سال ثابت» متعلق به سند تاریخی‌اند و مبنای اجرای جاری نیستند.

`survey.responses` شامل مشخصات مشتری/تماس، مرجع فاکتور/اقلام، service channel، رضایت، علت و پیگیری مدیر است؛ فایل 21/22 مرجع نام دقیق فیلدهای فرم‌اند. خروجی تماس حساس است و نمونهٔ واقعی اینجا نمی‌آید.

`sepidsaudit` سلسلهٔ import batch→raw block→event→eventItems/changes/alerts→reviews/links دارد. کلید منطقی رویداد و hash خام دو مفهوم مستقل‌اند. هیچ linkage قطعی به invoice فروش بدون دادهٔ مناسب فرض نشود؛ parser فایل 33 و قالب‌های templates مرجع‌اند.

`errorlog.entries`: id, at, localTime, message, stack, url, user, context, severity؛ فایل 31 آخرین ۱۰۰۰ مورد را نگه می‌دارد. پاک‌سازی جامع PII در این پیاده‌سازی تأیید نشده است. auditهای Client با هویت session قابل تغییر، audit قابل اتکای سروری نیستند.

## ۴. مبالغ، تاریخ، وضعیت و dropdown

- مبالغ معمول pricing/inventory/finance/assets تومان‌اند؛ cash report ورودی ریال دارد و برای نمایش/گردش ÷۱۰ می‌شود. raw import sourceCurrency را حفظ کنید؛ واحد هر فیلد باید روشن باشد.
- تاریخ کسب‌وکار عمدتاً شمسیِ صفرپر `YYYY/MM/DD`، برخی importها فشرده و audit timestampها ISO-8601 هستند. sort متنی فقط با قالب همگن معتبر است. `0000/00/00` در نسخه‌های رسپی Legacy sentinel است، نه تاریخ واقعی قابل ساختن در فرم تازه.
- quantity در واحد مصرف/موجودی و packageQuantity نسبت صریح بسته است؛ تبدیل جرم به حجم بدون ضریب معتبر ممنوع. اعداد فارسی/عربی و اعشار فارسی در مسیرهای اصلاح‌شده پشتیبانی می‌شوند؛ تمام Legacyها parser یکسان ندارند.
- status عمومی واحد نداریم: فعال/غیرفعال، posted/void، draft/finalized، approved، closed، pending و وضعیت‌های فارسی سفارش/بازبینی بسته به entity. archive با `isArchived` یا `IsArchived` نیز دیده می‌شود. تغییر case یا یکسان‌سازی نیازمند migration است.
- masterهای dropdown: HR.lists و settings؛ pricing.lists برای دسته/واحد و کاتالوگ برای قلم؛ suppliers.lists برای گروه/روش؛ inventory.locations و inventory.settings.paymentLocations؛ cashreport.transferAccounts/cashRecipients؛ assets.lists و survey.settings. ابزار انتخابگر مشترک `RayoSearchPicker` در 43 است؛ **سرویس مرکزی واحد برای همهٔ dropdownها وجود ندارد**.

## ۵. قرارداد HTTP فعلی

ریشه از `RAYO_ENV.API_ORIGIN + API_PREFIX + API_CONTROLLER` ساخته می‌شود. تعریف‌های دقیق در [Gateway](../js/config.js) و [Controller مرجع](../backend-prefrence/RayoDataController.optimized.cs) موجود است.

| درخواست | module کجاست؟ | بدنه/نتیجه |
|---|---|---|
| `GET /api/v1.0/RayoData/Load?module=personnel` | query؛ Client hr به personnel تبدیل می‌شود | سند کامل؛ `_` برای cache bust |
| `POST /api/v1.0/RayoData/Save?module=inventory` | query | سند کامل JSON؛ Server مرجع JToken می‌پذیرد |
| `POST /api/v1.0/RayoData/Query` | JSON body | یک collection، فیلتر/تاریخ/sort/page |
| `POST /api/v1.0/RayoData/Mutate` | JSON body | insert/update/upsert/archive یک رکورد |

کامنت ابتدای config دربارهٔ querystring اجباری برای همهٔ درخواست‌ها با اجرای واقعی Query/Mutate منطبق نیست؛ کد ارسال body مرجع است. headerهای POST، `Content-Type: application/json; charset=utf-8` و Accept هستند؛ `credentials:'omit'`، timeout و AbortController مصرف می‌شوند.

Load پاسخ شیء، JSON-stringشده، envelopeهای data/result/value و aliasهای ماژول را باز می‌کند. 500 یک retry پس از ۷۰۰ms دارد؛ خطای دیگر به bootstrap نمی‌رود. `{}` یک ماژول خالیِ initialized=false است؛ وجود صرف defaults مجوز Save نیست.

Save عادی به Load موفق/ready و initialized=true نیاز دارد، به استثنای مسیرهای صریح Initialize و errorlog. meta.serverSaveToken و updatedAt اضافه و پس از POST، GET در فاصله‌های ۵۰۰/۱۵۰۰/۳۰۰۰ms کنترل می‌شود. token/time تأیید نسخه است؛ verify موفق بدون مقایسهٔ فیلدها تضمین عدم حذف DTO نیست. برخی مسیرهای حساس، محتوای فیلدها را نیز مقایسه می‌کنند. `verify:false` و allow* گزینه‌های داخلی محدودند و الگوی توسعهٔ عادی نیستند.

### Query — نمونهٔ ساختگی مطابق serializer و QA

```json
{
  "module": "personnel",
  "collection": "tipGroups",
  "filters": {},
  "dateField": "receiveDate",
  "from": "1405/06/01",
  "to": "1405/06/31",
  "sortBy": "receiveDate",
  "descending": true,
  "includeArchived": false,
  "page": 1,
  "pageSize": 100
}
```

```json
{"items":[],"page":1,"pageSize":100,"total":0,"totalPages":0,"version":7,"updatedAt":"2026-09-19T00:00:00Z"}
```

صفحه از ۱، اندازه پیش‌فرض ۱۰۰ و حداکثر ۵۰۰ است. filters در Controller برابری‌اند، نه query language یا جست‌وجوی دلخواه. بازهٔ تاریخ شامل ابتدا/انتها و مقایسه متنی است؛ sort تک‌فیلدی است. collection نقطه‌ای مجاز است؛ نبود collection پاسخ خالی دارد. archive از `IsArchived` با خواندن case-insensitive شناخته می‌شود. کل سند در Server مرجع از فایل خوانده و در حافظه فیلتر می‌شود؛ pagination به معنی query دیتابیس نیست.

Queryهای همسان در حال اجرا در Gateway deduplicate می‌شوند. version ماژول نگهداری می‌شود؛ Query نه snapshot کامل تولید می‌کند و نه initialized را اثبات می‌کند. گزارش وجوه تغییر version میان صفحات را رد می‌کند؛ همهٔ readerهای Legacy این کنترل را ندارند.

### Mutate — نمونهٔ ساختگی، اجرا نشود

```json
{
  "module": "personnel",
  "collection": "tipGroups",
  "operation": "archive",
  "recordId": "QA-TIP-001",
  "idField": "id",
  "expectedVersion": 7,
  "requestId": "00000000-0000-4000-8000-000000000001",
  "data": {}
}
```

Gateway idField را پیش‌فرض `id` می‌گذارد؛ DTO مرجع پیش‌فرض `RecordID` دارد. recordId/requestId/expectedVersion در Server لازم‌اند. version باید از Query معتبر (یا Load دارای version واقعی) بیاید؛ **Load Controller موجود raw JSON می‌دهد و نسخهٔ metadata را در envelope اضافه نمی‌کند**، پس Load همیشه نسخهٔ قابل استفاده برای Mutate نمی‌دهد.

update/upsert در Controller با MergeArrayHandling.Replace و MergeNullValueHandling.Merge انجام می‌شوند: آرایهٔ فرزند جایگزین و null صریح merge می‌شود. رکورد کوچک ناقص را بدون بررسی semantics به update ندهید. archive فقط IsArchived/UpdatedAt را می‌نویسد؛ همهٔ data همراه درخواست archive لزوماً ثبت نمی‌شود. audit سروری مرجع CreatedAt/UpdatedAt با نام PascalCase دارد و ممیزی actor کامل ندارد.

requestId تکراری در فهرست ۲۰۰ مورد اخیر بدون اجرای دوباره پاسخ duplicate می‌گیرد؛ این تضمین idempotency نامحدود/تراکنشی نیست. داده و metadata جدا نوشته می‌شوند و قفل process-local است. تعارض version با HTTP 409 رد می‌شود؛ Gateway همهٔ 409های Mutate را version_conflict معرفی می‌کند، حتی وقتی Server علت دقیق دیگری مانند record_exists داده باشد.

### خطا و snapshot ناقص

`RayoApiError`: status, code, message, response, url, method و cause اختیاری. خطاهای Client: timeout، request_aborted، network_error، empty_response، invalid_json، invalid_query_response، version_unavailable. خطاهای Server مرجع: unknown_module، data_not_found، invalid_server_json، read_failed/save_failed/query_failed/mutation_failed، invalid_collection، record_not_found، record_exists و version_conflict.

```json
{"code":"version_conflict","message":"Server data changed after this collection was loaded. Query again before retrying.","expectedVersion":7,"currentVersion":8}
```

مسیر ایمن توسعه: Load کامل معتبر→clone با حفظ unknown fields→تغییر محدود→Save→Load و مقایسه؛ یا Query→Mutate رکورد→Query مجدد. **هرگز** items یک صفحه یا state حاصل از Load ناموفق را با Save کامل نفرستید. guard Gateway به‌تنهایی completeness، همهٔ FKها یا هم‌زمانی Save قدیمی را تضمین نمی‌کند. تعارض و نتیجهٔ نامطمئن نیاز بازخوانی/تصمیم‌اند، نه retry با شناسهٔ تازه یا overwrite خودکار.

## ۶. Seed، منشأ و migration

| فایل seed | نقش و محتوای اولیهٔ بررسی‌شده |
|---|---|
| personnel-data.seed.json | ۱۲ پروندهٔ اولیه و مدل/فهرست HR؛ اطلاعات شخصی آن اینجا تکثیر نشده |
| pricing-data.seed.json | ۶۱۵ قلم، ۳۷۹ منو، ۹۱۲ خط رسپی، ۵۳۱ تاریخچه قیمت ماده |
| suppliers-data.seed.json | ۶۱۵ mirror قلم؛ suppliers/supplierItems اولیه خالی |
| inventory-data.seed.json | ۵ محل و تنظیمات؛ آرایه‌های عملیات اولیه خالی |
| cash-report-data.seed.json | ۲ صندوقدار اولیه، reports/مقاصد خالی و تنظیمات |
| assets-data.seed.json | ۱۹۰ نوع دارایی تجمیعی؛ تاریخچه عملیات اولیه خالی |
| finance-data.seed.json | تنظیمات/فهرست و سند مالی خالی |
| survey-data.seed.json | فهرست رضایت/کانال و responses خالی |
| error-log-data.seed.json | schema خالی لاگ؛ وجود فایل به معنی Seed در خطای Load نیست |
| sepids-audit-data.seed.json | تنظیم ممیزی و هشت collection خالی |

`seed/manifest.json` منشأ و build تاریخی است، نه manifest انتشار جاری. منشأ قیمت/منو، فایل‌های `seed/source-excel/انواع کالای خام.xlsx`، `آیتمهای منو.xlsx` و رسپی `Junction.xlsx` است. فایل‌های `archive/kham_v9_5_3.xlsx` و `Item_v9_5_3.xlsx` تاریخی‌اند. گزارش قدیمی از ۵۳۶ کد سپیدز و ۷۹ قلم اضافه سخن می‌گفت؛ معیار مهاجرت زنده باید ID/code خود export باشد، نه الزام تعداد ثابت Seed. قیمت منشأ سپیدز ریال و Seed pricing تومان است. رسپی‌های جدید از فایل ناموجود اختراع نشده‌اند؛ `recipeSeedWins:false` تاریخی برای حفاظت ویرایش‌هاست.

`loadOrBootstrap` و `applySeedMigration` اکنون هیچ Seed/Save خودکاری انجام نمی‌دهند. migrationهای normalization ممکن است در حافظه شکل داده را تکمیل کنند؛ نوشتن فقط در اقدام صریح است. مهاجرت یک‌بارهٔ کاتالوگ مرکزی (`RayoCatalogV1010` در 43: کارت «مهاجرت یک‌باره به کاتالوگ مرکزی» در تنظیمات تأمین‌کنندگان فقط وقتی دادهٔ قابل انتقال وجود دارد) روی دادهٔ زنده انجام شده است؛ اقلام mirror به `pricing.ingredients` افزوده و روابط با `ingredientId` تکمیل شدند، `suppliers.items` حذف نشد، پیش از Save یک JSON از pricing و suppliers دانلود و Save ترتیبی pricing سپس suppliers با rollback جبرانی انجام می‌شود. `scripts/merge-pricing-into-supplier-seed.js` ابزار تاریخی Seed است، نه راه‌حل Load یا منبع master.

Initialize، Reset همهٔ جداول، Restore JSON مخصوص Reset و ZIP عمومی Backup عملیات متفاوت‌اند. راهنمای [Reset/Restore](SETTINGS_SEPARATION_AND_TABLE_RESET.md) مرجع است. `RAYO_DATA_MODEL_v10_8_0.json` در ریشه فقط fixture تست‌های `qa_v10_*` است؛ schema رسمی یا DTO جاری نیست. قالب‌های Excel/CSV در [EXCEL_IMPORT_FORMATS](EXCEL_IMPORT_FORMATS.md).

## نسخهٔ فرمول اقلام آماده (پنل جدید، BL-015)
`pricing.preparedItemVersions[]`: `{id: 'PIV-####', preparedItemId, version, effectiveFrom ('0000/00/00' = از ابتدا), countUnit, baseOutputQuantity, components[], status ('active' | 'superseded'), source ('baseline' | 'form' | 'merge'), note, createdAt, createdBy, supersededAt?, supersededBy?}`. خط قلم آماده در شمارش (`preparedLines`) و ضایعات قلم آماده `preparedItemVersion` همان روز را دارند؛ خط بازشدهٔ رسپی در موتور `fromPreparedVersion`.

## پیش‌فرض سطح کنترل گروه‌ها (پنل جدید، BL-088)
`inventory.settings.groupControlLevels`: `{نام گروه کالا: 'PRECISE' | 'PARKED'}` (نبودن = سبک). `itemControlLevels` همچنان انتخاب خود قلم است و نبودنش یعنی «پیش‌فرض گروه». متریک‌های انبارگردانی و بستن دوره `parkedVariance`، `parkedShortage` و `parkedItems` جدا دارند.

## تغییر واحد اصلی با تبدیل (پنل جدید، BL-095)
`pricing.ingredients[].baseUnitChanges[]`: `{id: 'BUC-…', from, to, k, at, by, reason, renamesBefore?}` (k = چند واحد تازه در یک واحد قبلی؛ `baseUnitRenames` قبلی به `renamesBefore` می‌رود). `inventory.unitChanges[]`: `{id, ingredientId, from, to, k, at, by, counts}`؛ همان `id` دو بار تبدیل نمی‌شود. ردیف‌های تبدیل‌شده `unitSnapshot` تازه می‌گیرند؛ ورود و شمارشی که واحد ورود نداشت `entryUnit` = واحد قبلی می‌گیرد تا «۲ بسته» همان‌طور نمایش داده شود.

## انبار بستهٔ سبک (پنل جدید، BL-087)
`inventory.settings.closedStore`: `{enabled, startDate, itemIds[], storePlaces[], sections[], updatedAt, updatedBy}`. حواله: ردیف `inventoryMovements` با `movementType: 'STORE_ISSUE'`، `fromLocationId` = انبار اصلی، `toLocationId: 'PRODUCTION'`، `section`، `quantity` به واحد پایه، `entryQuantity/entryUnit/entryUnitFactor`، `batchId: 'ISSB-…'`، `sourceKey: 'issue:…'`، `status` (`posted` / `void` با `voidReason`). شناسه `ISS-<reqId>-<n>`. موتور انبار این حرکت را در موجودی نمی‌خواند. اگر حواله را پرسنل ثبت کرده باشد، `createdByPersonnelId` هم دارد. دسترسی پرسنل: `personnel[].userAccess.permissions.storeIssues`، که بخش `inventory` را باز می‌کند.
