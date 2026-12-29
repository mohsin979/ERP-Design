/* HOF Partners' quote pages (2026-12-29, Mohsin: "have all of these services as [quote] templates … HTML files").

   The partner branch's services became quote templates: each one an HTML file in assets/quotes/partners, in
   HOF Partners' own look (hof-partners.com: its logo, deep green and lime), with one payment plan, a
   One-Time Payment — the price the service had, AED 0 where it had none; whoever makes the quote sets it.
   A few templates hold several services together, as the branch's own quotes do.

   One place writes every page: partnerPage(). The files are its output (assets/quotes/build-partners.mjs writes
   them again after a change here). It also writes a quote from before pages as a page, with the services that
   quote had (partnerPageOf; quotes.jsx translatedPage).

   The pages have no Download PDF of their own: that's the CRM's (quotePages.jsx downloadQuotePage). They hold no
   prices, payment terms or signing part either: Payment Plan and Signature are the CRM's sections.

   Plain JavaScript, no JSX: the script above reads this file too. */

/* `items`: what's included, each a title and a sentence. `need`: what the client gives. `out`: what the fee doesn't cover. */
const PARTNER_SERVICES = [
  {id:'monthly-cloud-bookkeeping', name:'Monthly Cloud Bookkeeping', price:0, lead:'Your books posted, reconciled and closed every month, with tax figures ready ahead of every filing deadline.',
    items:[['Transaction posting', 'All sales, purchases, expenses and bank activity posted and categorised each month.'], ['Reconciliations', 'Bank and card balances matched, with differences traced and explained.'], ['Management accounts', 'Monthly management accounts and your cash position after each month-end.'], ['Tax figures', 'VAT and Corporate Tax figures ready ahead of every filing deadline.']],
    need:['Bank and card statements for each month', 'Sales invoices, purchase bills and receipts', 'Access to your accounting software'], out:['Your accounting software subscription', 'Payroll and catch-up work for earlier months, which are quoted separately']},
  {id:'accounting-software-setup', name:'Accounting Software and Cloud Accounting Setup', price:0, lead:'Accounting software set up around how you trade, with your opening balances in place and a working handover.',
    items:[['Review', 'A review of your current accounting setup.'], ['Chart of accounts', 'Your chart of accounts built and the software configured, VAT codes included.'], ['Opening balances', 'Opening balances moved across and checked against your old records.'], ['Handover', 'A working handover, so your team can use the system from day one.']],
    need:['Your trade licence and VAT certificate, if registered', 'Closing balances or a trial balance from your current records', 'Access to the software you use today'], out:['The software subscription']},
  {id:'financial-reporting', name:'Financial Reporting', price:0, lead:'Reports that show how your business is doing, each period, in plain language.',
    items:[['Management reports', 'Management reports and key ratios each period.'], ['Margin and cash review', 'A review of your margins and cash position.'], ['Bank and investor reports', 'Reports for banks and investors on request.']],
    need:['Up-to-date books, or access to your accounting software', 'The reporting period and dates you work to'], out:['Bookkeeping for the period', 'An audit or audit opinion']},
  {id:'payroll', name:'Payroll, Payslips and End of Service Records', price:0, lead:'Salaries calculated correctly every month, a payslip for every employee, and records that agree with your accounts.',
    items:[['Salary calculations', 'Monthly pay, allowances, overtime and deductions calculated from the inputs you approve.'], ['Payslips', 'A payslip for every employee.'], ['End of service', 'End of service gratuity accrued and kept up to date.'], ['Records', 'Payroll records matched to the accounts.']],
    need:['Employee contracts and salary details', 'Joiners, leavers, overtime and leave each month', 'Your approval of each payroll run'], out:['Salary transfers, which you make from your own bank or exchange house']},
  {id:'backlog-accounting-4-months', name:'Backlog Accounting, 4 Months', price:2500, lead:'Your books for the previous 4 months brought up to date.',
    items:[['Missing months', 'The previous 4 months rebuilt from your bank statements, invoices and bills.'], ['Reconciliations', 'Bank balances matched month by month, with differences explained.'], ['Closed books', 'Each month closed, ready for ongoing bookkeeping and tax filings.']],
    need:['Bank and card statements for the 4 months', 'Sales invoices, purchase bills and receipts', 'The last closed balances you have'], out:['Overdue tax returns and any penalties']},
  {id:'backlog-accounting-11-months', name:'Backlog Accounting, 11 Months', price:7000, lead:'Your books for the previous 11 months brought up to date.',
    items:[['Missing months', 'The previous 11 months rebuilt from your bank statements, invoices and bills.'], ['Reconciliations', 'Bank balances matched month by month, with differences explained.'], ['Closed books', 'Each month closed, ready for ongoing bookkeeping and tax filings.']],
    need:['Bank and card statements for the 11 months', 'Sales invoices, purchase bills and receipts', 'The last closed balances you have'], out:['Overdue tax returns and any penalties']},
  {id:'vat-registration', name:'VAT Registration', price:0, lead:'Your business registered for VAT on EmaraTax, with clear guidance on what to keep afterwards.',
    items:[['Threshold check', 'Your turnover checked against the mandatory and voluntary registration thresholds.'], ['Registration', 'Preparation and submission of the VAT registration on EmaraTax.'], ['Authority queries', 'Follow-up questions from the Federal Tax Authority answered with you.'], ['Records', 'Guidance on the records your business must keep.']],
    need:['Trade licence', 'Emirates ID and passport copies of the owners and authorised signatories', 'Incorporation documents', 'A signed and stamped declaration of taxable supplies, with invoices or contracts as evidence'], out:['VAT returns', 'Any penalty for late registration']},
  {id:'vat-returns', name:'VAT Returns', price:0, lead:'Each VAT return prepared from your books, reviewed and filed before its deadline.',
    items:[['Preparation', 'Preparation and review of the VAT return for the period.'], ['Input VAT check', 'Input VAT claims checked against valid tax invoices.'], ['Your approval', 'The figures sent to you to approve before filing.'], ['Filing', 'Filing on EmaraTax by the due date.']],
    need:['Sales and purchase records for the period, with tax invoices', 'Bank statements for the period', 'EmaraTax access'], out:['The VAT you owe', 'Bringing late books up to date']},
  {id:'corporate-tax-registration', name:'Corporate Tax Registration', price:0, lead:'Your company registered for Corporate Tax on EmaraTax, with its tax period and filing dates confirmed.',
    items:[['Registration', 'Preparation and submission of the Corporate Tax registration on EmaraTax.'], ['Tax period', 'Confirmation of the tax period and filing dates.'], ['Registration number', 'Your tax registration number, ready for your books and invoices.']],
    need:['Trade licence', 'Emirates ID and passport copies of the owners and authorised signatories', 'Incorporation documents, such as the memorandum of association'], out:['The yearly Corporate Tax return', 'Any penalty for late registration']},
  {id:'corporate-tax-return', name:'Corporate Tax Return', price:0, lead:'Your yearly Corporate Tax return, with every figure reviewed before it is filed.',
    items:[['Return and workings', 'Preparation of the Corporate Tax return and supporting workings.'], ['Review', 'Review of every figure before filing.'], ['Filing', 'Filing on EmaraTax by the due date.']],
    need:['Financial statements or closed books for the tax period', 'Trade licence', 'EmaraTax access'], out:['The Corporate Tax due', 'An audit, when one is required']},
  {id:'corporate-tax-penalty-waiver', name:'Corporate Tax Penalty Waiver', price:1000, lead:'Your request to waive a Corporate Tax penalty, prepared and submitted.',
    items:[['Eligibility check', 'The penalty and your filing position checked against the conditions for a waiver.'], ['Request', 'Preparation and submission of the waiver request with its supporting documents.'], ['Follow-up', 'Follow-up questions from the Federal Tax Authority answered with you.']],
    need:['The penalty notice', 'Trade licence', 'EmaraTax access'], out:['The penalty itself', 'Returns that are still to be filed'], note:'The Federal Tax Authority decides whether the penalty is waived.'},
  {id:'tax-de-registration', name:'Tax De-Registration', price:1000, lead:'Your tax registration cancelled properly, after a check that nothing is left open.',
    items:[['Outstanding check', 'Unfiled returns, unpaid tax and penalties checked before anything is submitted.'], ['Reason and dates', 'The reason, its effective date and your deadline confirmed.'], ['Application', 'The de-registration application prepared and filed.'], ['Follow-up', 'Help with your answers if the Federal Tax Authority asks for more.']],
    need:['Trade licence, or its cancellation', 'A liquidation letter or turnover figures, whichever applies', 'EmaraTax access'], out:['Overdue returns', 'Any tax or penalties you owe']},
  {id:'e-invoicing-readiness', name:'UAE Electronic Invoicing Readiness', price:0, lead:'Your data, your system and your team ready for UAE electronic invoicing.',
    items:[['Review', 'A review of your invoice data and your accounting system.'], ['Service provider', 'Help to choose and onboard an Accredited Service Provider.'], ['Testing', 'Testing before you go live.']],
    need:['Sample sales invoices and credit notes', 'Customer and supplier records with their tax registration numbers', 'Access to your accounting system'], out:['Accredited Service Provider fees, which are charged separately']},
  {id:'tax-health-check', name:'VAT and Corporate Tax Health Check', price:0, lead:'A clear picture of where your VAT and Corporate Tax stand, and what to fix.',
    items:[['Review', 'A review of your current VAT and Corporate Tax position.'], ['Written findings', 'A written list of gaps and the steps to fix them.']],
    need:['Your latest VAT and Corporate Tax returns', 'Your books, or access to your accounting software'], out:['Corrections and filings that follow from the review']},
  {id:'aml-registration', name:'AML Registration', price:2000, lead:'Your business registered for anti-money laundering reporting on the goAML portal.',
    items:[['Activity check', 'The activity on your licence and the authority that supervises you confirmed.'], ['Document pack', 'Your documents collected and prepared the way the Ministry asks for them.'], ['Registration', 'Pre-registration, then the registration on goAML.'], ['Handover', 'Your login confirmed, and the duties that stay with your business explained.']],
    need:['Trade licence', 'An authorisation letter for the compliance officer, on letterhead and stamped', 'The compliance officer’s Emirates ID or passport', 'A UAE mobile number'], out:['AML policies and staff training', 'Acting as your compliance officer, or filing reports']},
  {id:'financial-statements-audit-preparation', name:'Financial Statements and Audit Preparation', price:0, lead:'Year-end financial statements and every schedule ready before the auditor starts.',
    items:[['Financial statements', 'Year-end financial statements prepared.'], ['Supporting schedules', 'Supporting schedules for the auditor, the free zone or the bank.']],
    need:['Your books and trial balance for the year', 'Bank confirmations, contracts and loan agreements', 'Last year’s financial statements'], out:['The audit itself, and the auditor’s fee']},
  {id:'audit-report', name:'Audit Report Services', price:0, lead:'A licensed annual audit report for your company, coordinated from start to finish.',
    items:[['Audit report', 'Licensed annual audit report for the company, issued by our partner audit firm.'], ['Coordination', 'Coordinated with the financial statements and schedules.']],
    need:['Trade licence and memorandum of association', 'Financial statements and trial balance for the year', 'Bank statements and supporting documents the auditor asks for'], out:['Preparing the financial statements, unless it is part of this quotation']},
  {id:'liquidation-report', name:'Liquidation Reports', price:0, lead:'The liquidation report your authority asks for, and an orderly close for your company.',
    items:[['Liquidator', 'Licensed liquidator appointment and closure report.'], ['Tax de-registration', 'Tax de-registration coordinated with the closure.']],
    need:['Trade licence and memorandum of association', 'The resolution to close the company', 'Final accounts and bank statements'], out:['Newspaper notices and authority fees', 'Overdue returns and any tax or penalties you owe']},
  {id:'saudi-vat-withholding-tax', name:'Saudi Arabia VAT and Withholding Tax Support', price:0, lead:'VAT, electronic invoicing and withholding tax support for businesses in Saudi Arabia.',
    items:[['VAT', 'VAT support for Saudi Arabia.'], ['Electronic invoicing and withholding tax', 'ZATCA electronic invoicing and withholding tax support.'], ['Local adviser', 'Prepared with a locally licensed adviser where required.']],
    need:['Commercial registration and VAT certificate', 'Sales, purchase and payment records for the period', 'Access to your accounting system'], out:['Tax due to ZATCA', 'Fees of a locally licensed adviser']},
  {id:'uk-us-canada-bookkeeping', name:'UK, US and Canada Bookkeeping and Local Filing Support', price:0, lead:'Books kept on an agreed schedule and ready for your local filings.',
    items:[['Bookkeeping', 'Bookkeeping through cloud software or a shared folder on an agreed schedule.'], ['Local filings', 'Local filing support, working alongside a locally licensed adviser where required.']],
    need:['Access to your accounting software, or a shared folder', 'Bank statements, invoices and bills', 'Your local adviser’s contact, if you have one'], out:['Your accounting software subscription', 'Fees of a locally licensed adviser']},
  {id:'new-trade-licence', name:'New Trade Licence', price:0, lead:'Your new mainland or free zone company licence, followed up until it is issued.',
    items:[['Application', 'Trade licence application for a mainland or free zone company.'], ['Approvals', 'Approvals and follow-up until the licence is issued.']],
    need:['Passport copies and photos of the shareholders and manager', 'Your preferred trade names and business activities', 'Office or lease details, where required'], out:['Government and free zone fees, which are charged separately']},
  {id:'trade-licence-renewal', name:'Trade Licence Renewal', price:0, lead:'Your trade licence renewed, and followed up with the licensing authority.',
    items:[['Renewal', 'Renewal of the trade licence.'], ['Follow-up', 'Follow-up with the licensing authority.']],
    need:['Current trade licence', 'A valid lease or office agreement', 'Emirates ID and passport copies of the owners'], out:['Government and free zone fees, which are charged separately']},
  {id:'trade-licence-amendment', name:'Trade Licence Amendment', price:0, lead:'The details or activities on your trade licence, amended.',
    items:[['Amendment', 'Amendment of the trade licence details or activities.'], ['Follow-up', 'Follow-up with the licensing authority until the change is made.']],
    need:['Current trade licence', 'The change you need', 'Emirates ID and passport copies of the owners'], out:['Government and free zone fees, which are charged separately']},
  {id:'pro-services', name:'PRO Services for DED, MOHRE and Immigration', price:0, lead:'Your government transactions, handled from one point of contact.',
    items:[['Government transactions', 'Transactions with DED, MOHRE and immigration prepared and submitted.'], ['One point of contact', 'One person follows each transaction and tells you where it stands.']],
    need:['Trade licence and establishment card', 'Passport and Emirates ID copies of the people concerned'], out:['Government fees, which are charged separately']},
  {id:'bank-account-opening', name:'Bank Account Opening Consultancy', price:2000, lead:'Your application for a business bank account, prepared and followed up.',
    items:[['Choice of bank', 'The banks that suit your activity and your needs, compared with you.'], ['Application', 'The application and its documents prepared.'], ['Follow-up', 'Follow-up with the bank until it gives its answer.']],
    need:['Trade licence and memorandum of association', 'Passport and Emirates ID copies of the owners and signatories', 'A short description of your business, and personal bank statements'], out:['Bank charges and the minimum balance'], note:'The bank decides whether an account is opened.'},
  {id:'management-consultancy', name:'Management Consultancy', price:0, lead:'Advice for your business, with its scope and results agreed in writing.',
    items:[['Advisory support', 'Advisory support agreed with you.'], ['Scope', 'Scope and deliverables confirmed in writing.']],
    need:['The question or decision you want help with', 'The figures and documents behind it'], out:['Work outside the agreed scope']},
];
// Several services on one page, as the branch quotes them together.
const PARTNER_BUNDLES = [
  {id:'everyday-accounting', name:'Everyday Accounting', lead:'Your books, payroll, software and reports, kept by one team.', services:['monthly-cloud-bookkeeping', 'payroll', 'accounting-software-setup', 'financial-reporting'],
    need:['Bank and card statements for each month', 'Sales invoices, purchase bills and receipts', 'Closing balances or a trial balance from your current records', 'Employee contracts and salary details, then joiners, leavers, overtime and leave each month'], out:['Your accounting software subscription', 'Catch-up work for earlier months', 'Salary transfers, which you make from your own bank or exchange house']},
  {id:'accounting-and-vat', name:'Accounting and VAT', lead:'Your books and your VAT, handled together.', services:['monthly-cloud-bookkeeping', 'vat-returns', 'vat-registration'],
    need:['Bank and card statements for each month', 'Sales invoices, purchase bills and receipts', 'Trade licence and incorporation documents', 'Emirates ID and passport copies of the owners and authorised signatories', 'EmaraTax access'], out:['Your accounting software subscription', 'Payroll and catch-up work for earlier months', 'The VAT you owe, and any penalty for late registration']},
  {id:'tax-and-compliance', name:'Tax and Compliance', lead:'Your VAT, Corporate Tax and electronic invoicing, handled on time.', services:['vat-registration', 'vat-returns', 'corporate-tax-registration', 'corporate-tax-return', 'e-invoicing-readiness', 'tax-health-check'],
    need:['Trade licence and incorporation documents', 'Emirates ID and passport copies of the owners and authorised signatories', 'Closed books or financial statements for the tax period', 'Sales and purchase records with tax invoices', 'EmaraTax access'], out:['The tax you owe, and any penalties', 'Bringing late books up to date', 'Accredited Service Provider fees, which are charged separately', 'An audit, when one is required']},
  {id:'reporting-and-assurance', name:'Reporting and Assurance', lead:'Statements and reports your authority, your bank and your investors can rely on.', services:['financial-statements-audit-preparation', 'audit-report', 'liquidation-report'],
    need:['Trade licence and memorandum of association', 'Books and trial balance for the year', 'Bank statements, contracts and loan agreements', 'Last year’s financial statements', 'The resolution to close the company, for a liquidation report'], out:['Bookkeeping for the period', 'Newspaper notices and authority fees', 'Overdue returns and any tax or penalties you owe']},
  {id:'cross-border', name:'Cross Border', lead:'Books and tax support for your business outside the UAE.', services:['saudi-vat-withholding-tax', 'uk-us-canada-bookkeeping'],
    need:['Company registration and VAT certificate', 'Bank statements, invoices and bills', 'Access to your accounting software, or a shared folder', 'Your local adviser’s contact, if you have one'], out:['The tax you owe', 'Your accounting software subscription', 'Fees of a locally licensed adviser']},
  {id:'corporate-services', name:'Corporate Services', lead:'Your licence and your government transactions, handled for you.', services:['new-trade-licence', 'trade-licence-renewal', 'trade-licence-amendment', 'pro-services'],
    need:['Current trade licence, if you have one', 'Passport and Emirates ID copies of the owners and manager', 'Your business activities and preferred trade names', 'A valid lease or office agreement'], out:['Government and free zone fees, which are charged separately']},
];
const PARTNER_TERMS = ['This quotation can be accepted until the date shown above.', 'Fees are in UAE Dirhams. VAT is added at the rate shown where it applies.',
  'Fees cover the services listed only. Government fees, free zone fees, translation, courier and other third party charges are charged separately at cost unless stated.',
  'Work starts after we receive your signed acceptance and the first payment.', 'Recurring services are invoiced for each billing period agreed.',
  'If the number of transactions, employees or entities differs from what we discussed, we will agree any change to the fees with you in writing.'];

const PARTNER_LOGO = '<svg class="logo" style="color:#fff" role="img" aria-label="HOF Partners" viewBox="0 0 635 116" fill="none"><path class="lime" fill="#c5f04a" d="M 148.25 33.06 L 148.25 8.03 A 50 50 0 0 1 196.47 56.25 L 171.44 56.25 A 25 25 0 0 0 148.25 33.06 Z"/><path d="M 0 8 H 22.5 V 48.75 H 65.5 V 8 H 88 V 108 H 65.5 V 67.25 H 22.5 V 108 H 0 Z M 144.75 8.03 A 50 50 0 1 0 196.47 59.75 L 171.44 59.75 A 25 25 0 1 1 144.75 33.06 Z M 205 8 H 275 V 26.5 H 205 Z M 205 48.75 H 258.5 V 67.25 H 227.5 V 108 H 205 Z" fill="currentColor"/><rect x="306" y="1" width="2.5" height="114" rx="1.25" fill="currentColor" opacity=".5"/><path d="M345.41 30.58V59H341.27V30.58ZM352.35 48.95H344.44V45.25H351.48Q354.26 45.25 355.74 43.75Q357.23 42.26 357.23 39.7Q357.23 37.12 355.75 35.7Q354.28 34.29 351.6 34.29H343.68V30.58H352.35Q355.17 30.58 357.23 31.73Q359.29 32.88 360.43 34.93Q361.56 36.99 361.56 39.74Q361.56 42.41 360.43 44.49Q359.29 46.58 357.22 47.77Q355.15 48.95 352.35 48.95Z M379.63 59H375.35L385.68 30.58H390.18L400.55 59H396.2L393.71 52.05H382.11ZM387.39 37.31 383.35 48.51H392.49L388.42 37.31Q388.28 36.84 388.12 36.35Q387.96 35.87 387.9 35.54Q387.84 35.85 387.71 36.34Q387.57 36.84 387.39 37.31Z M420.67 59H416.53V30.58H427.27Q431.9 30.58 434.51 32.87Q437.12 35.15 437.12 39.19Q437.12 42.13 435.72 44.16Q434.32 46.19 431.72 47.11L437.37 59H432.82L427.62 47.92H420.67ZM420.67 34.29V44.26H427.29Q429.89 44.26 431.34 42.92Q432.79 41.58 432.79 39.23Q432.79 36.83 431.32 35.56Q429.85 34.29 427.27 34.29Z M464.49 32.51V59H460.35V32.51ZM451.87 34.4V30.58H472.97V34.4Z M493.18 59H489.08V30.58H493.2L508.61 53.86H507.45V30.58H511.54V59H507.45L492.04 35.74H493.18Z M547.73 59H530.32V30.58H547.71V34.4H532.69L534.46 32.84V42.86H546.38V46.52H534.46V56.77L532.69 55.18H547.73Z M569.66 59H565.52V30.58H576.26Q580.89 30.58 583.5 32.87Q586.11 35.15 586.11 39.19Q586.11 42.13 584.71 44.16Q583.31 46.19 580.71 47.11L586.36 59H581.81L576.61 47.92H569.66ZM569.66 34.29V44.26H576.28Q578.88 44.26 580.33 42.92Q581.78 41.58 581.78 39.23Q581.78 36.83 580.31 35.56Q578.84 34.29 576.26 34.29Z M601.88 38.31Q601.88 35.86 603.12 34Q604.37 32.15 606.59 31.11Q608.82 30.07 611.74 30.07Q614.51 30.07 616.56 31.04Q618.61 32.01 619.77 33.82Q620.94 35.62 621.07 38.11H616.92Q616.78 36.06 615.4 34.92Q614.03 33.78 611.7 33.78Q609.14 33.78 607.58 34.97Q606.01 36.16 606.01 38.19Q606.01 39.85 606.96 40.86Q607.91 41.86 609.86 42.33L614.5 43.41Q618.02 44.19 619.78 46.08Q621.54 47.98 621.54 51.04Q621.54 53.59 620.29 55.5Q619.03 57.41 616.76 58.45Q614.48 59.49 611.42 59.49Q608.52 59.49 606.31 58.51Q604.11 57.53 602.86 55.72Q601.62 53.92 601.5 51.49H605.68Q605.74 53.46 607.29 54.61Q608.84 55.77 611.44 55.77Q614.18 55.77 615.79 54.58Q617.41 53.38 617.41 51.37Q617.41 49.73 616.5 48.73Q615.59 47.72 613.64 47.27L609.01 46.21Q605.5 45.43 603.69 43.44Q601.88 41.45 601.88 38.31Z" fill="currentColor"/><text x="341" y="88" textLength="284" lengthAdjust="spacing" fill="currentColor" style="font-family:Satoshi,Arial,sans-serif;font-size:14.5px;font-weight:700">ACCOUNTING <tspan font-weight="800">|</tspan> TAX <tspan font-weight="800">|</tspan> ADVISORY</text></svg>';
const PARTNER_CSS = `:root{--green:#0f2a1d;--forest:#173d2a;--moss:#2f6b47;--lime:#c5f04a;--mist:#f3f5f1;--sage:#d5ddd0;--soft:#46584d;--paper:#ffffff}
*,*::before,*::after{box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--paper);color:var(--green);font:400 17px/1.55 Satoshi,"DM Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
h1,h2,h3,p,ul,dl,dd{margin:0;padding:0}ul{list-style:none}a{color:inherit}
.wrap{max-width:1040px;margin:0 auto;padding:0 32px}
.cover{background:var(--green);color:#fff;border-radius:0 0 28px 28px;overflow:hidden;position:relative}
.bar{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:28px 0}
.logo{display:block;width:187px;height:auto}
.sign{display:inline-block;background:var(--lime);color:var(--green);font-weight:500;font-size:16px;text-decoration:none;border-radius:999px;padding:10px 22px;white-space:nowrap}
.sign:hover{background:#d3f86a}.sign:focus-visible{outline:2px solid #fff;outline-offset:3px}
.ring{position:absolute;right:-96px;top:112px;width:272px;height:272px}
.title{position:relative;padding:76px 0 64px;max-width:760px}
h1{font-size:60px;line-height:1.06;font-weight:500;letter-spacing:-.03em;text-wrap:balance}
.rule{display:block;width:148px;height:18px;margin:26px 0 24px}
.lead{font-size:20px;line-height:1.5;color:#d6dfd8;max-width:560px}
.facts{position:relative;display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1.3fr) minmax(0,.75fr) minmax(0,.75fr);gap:24px;border-top:1px solid rgba(255,255,255,.18);padding:24px 0 40px}
dt{font-size:14px;color:#a9b8ae}dd{font-weight:500;overflow-wrap:anywhere}dd a{display:block;font-weight:400;font-size:15px;color:#d6dfd8;text-decoration:none}
.part{padding:72px 0 0}
h2{font-size:34px;line-height:1.15;font-weight:500;letter-spacing:-.02em}
.rows{margin-top:28px;border-bottom:1px solid var(--sage)}
.row{display:grid;grid-template-columns:minmax(0,300px) minmax(0,1fr);gap:8px 40px;padding:20px 0;border-top:1px solid var(--sage)}
h3{font-size:18px;line-height:1.4;font-weight:500}.row p{color:var(--soft)}
.row .price{color:var(--green);font-weight:500;margin-top:2px;font-variant-numeric:tabular-nums}
.ticks li{position:relative;padding:0 0 0 24px;color:var(--soft)}.ticks li+li{margin-top:8px}
.ticks li::before{content:"";position:absolute;left:0;top:.52em;width:8px;height:8px;border-radius:50%;background:var(--moss)}
.two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px;margin-top:56px}
.card{background:var(--mist);border-radius:20px;padding:28px}.card h2{font-size:22px;letter-spacing:-.01em}.card ul{margin-top:16px}
.card.out .ticks li::before{height:2px;top:.75em;border-radius:1px}
.note{margin-top:24px;color:var(--soft)}
.terms{margin-top:20px;max-width:780px;font-size:15px}
.foot{margin-top:80px;background:var(--green);color:#d6dfd8;font-size:15px}
.foot .wrap{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:24px 56px;padding-top:36px;padding-bottom:36px;align-items:start}
.foot a{text-decoration:none}.foot p+p{margin-top:2px}
@media(max-width:760px){body{font-size:16px}.wrap{padding:0 20px}.bar{padding:20px 0}.logo{width:140px}.sign{font-size:15px;padding:9px 16px}.ring{display:none}.title{padding:44px 0 40px}h1{font-size:38px}.lead{font-size:18px}
.facts{grid-template-columns:1fr 1fr;padding-bottom:28px}.part{padding-top:52px}h2{font-size:28px}.row{grid-template-columns:minmax(0,1fr);gap:4px}.two{grid-template-columns:minmax(0,1fr);margin-top:40px}.foot .wrap{grid-template-columns:minmax(0,1fr)}}
@media print{@page{size:A4;margin:0}body{font-size:14px}.cover,.card,.foot{-webkit-print-color-adjust:exact;print-color-adjust:exact}.cover{border-radius:0}.sign{display:none}.wrap{max-width:none;padding-left:48px;padding-right:48px}
.title{padding:52px 0 44px;max-width:540px}h1{font-size:42px}.lead{font-size:16px}.ring{display:block;right:-84px;top:84px;width:220px;height:220px}.facts{grid-template-columns:minmax(0,1.2fr) minmax(0,1.3fr) minmax(0,.75fr) minmax(0,.75fr);gap:16px;padding-bottom:30px}dt,dd a{font-size:12px}
.part{padding-top:40px}h2{font-size:24px}.rows{margin-top:16px}.row{grid-template-columns:200px minmax(0,1fr);gap:4px 28px;padding:11px 0;break-inside:avoid}h3{font-size:14.5px}.ticks li+li{margin-top:5px}.two{grid-template-columns:minmax(0,1fr) minmax(0,1fr);margin-top:28px;break-inside:avoid}html body #qpPlan,html body #qpSign{padding:36px 48px}.card{padding:20px;border-radius:14px}.card h2{font-size:17px}.card ul{margin-top:10px}
.terms{font-size:12.5px;margin-top:12px}.foot{margin-top:40px;font-size:12px}.foot .wrap{grid-template-columns:minmax(0,1fr) auto auto;padding-top:22px;padding-bottom:22px;gap:16px 32px}}`;
const partnerEsc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
const partnerList = (list) => `<ul class="ticks">${list.map(x => `<li>${partnerEsc(x)}</li>`).join('')}</ul>`;

/* A page: `def` {name, lead, items | groups:[{name, price?, lines}], need, out, note, terms}. */
function partnerPage(def){
  const groups = def.groups || null, terms = def.terms || PARTNER_TERMS;
  const rows = groups ? groups.map(g => `<div class="row"><div><h3>${partnerEsc(g.name)}</h3>${g.price ? `<p class="price">${partnerEsc(g.price)}</p>` : ''}</div>${g.lines.length > 1 ? partnerList(g.lines) : `<p>${partnerEsc(g.lines[0] || '')}</p>`}</div>`)
    : def.items.map(([t, d]) => `<div class="row"><h3>${partnerEsc(t)}</h3><p>${partnerEsc(d)}</p></div>`);
  const card = (cls, title, list) => list && list.length ? `<div class="card${cls}"><h2>${title}</h2>${partnerList(list)}</div>` : '';
  const cards = [card('', 'What we need from you', def.need), card(' out', 'Not included', def.out)].filter(Boolean);
  return `<!DOCTYPE html>
<html lang="en" data-erp-quote>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${partnerEsc(def.name)}, HOF Partners</title>
<link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700&display=swap">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&display=swap">
<style>
${PARTNER_CSS}
</style>
</head>
<body>
<!-- Cover -->
<header class="cover">
  <svg class="ring" viewBox="0 0 200 200" aria-hidden="true"><path fill="#1d4a33" d="M96.5 0A100 100 0 1 0 200 103.5H150A50 50 0 1 1 96.5 50Z"/><path fill="#c5f04a" d="M103.5 0A100 100 0 0 1 200 96.5H150A50 50 0 0 0 103.5 50Z"/></svg>
  <div class="wrap">
    <div class="bar">${PARTNER_LOGO}<a class="sign" href="#qpSign">Review and sign</a></div>
    <div class="title">
      <h1>${partnerEsc(def.name)}</h1>
      <svg class="rule" viewBox="0 0 148 18" aria-hidden="true"><path d="M1.5 9H132" stroke="#c5f04a" stroke-width="3" stroke-linecap="round"/><circle cx="139" cy="9" r="9" fill="#c5f04a"/></svg>
      <p class="lead">${partnerEsc(def.lead)}</p>
    </div>
    <dl class="facts">
      <div><dt>Prepared for</dt><dd><span data-erp="recipient.name">Sample Client</span><a data-erp="recipient.email" href="mailto:sample.client@email.com">sample.client@email.com</a></dd></div>
      <div><dt>Prepared by</dt><dd><span data-erp="owner.name">Consultant</span><a data-erp="owner.email" href="mailto:info@hof-partners.com">info@hof-partners.com</a><a data-erp="owner.phone" href="tel:+971545424854">+971 54 542 4854</a></dd></div>
      <div><dt>Quotation</dt><dd><span data-erp="number">Q-2026-0000</span></dd></div>
      <div><dt>Valid until</dt><dd><span data-erp="validUntil">16 January 2027</span></dd></div>
    </dl>
  </div>
</header>
<main>
<!-- ${groups ? 'Services' : 'What is included'} -->
<section class="part"><div class="wrap">
  <h2>${groups ? 'Services' : 'What’s included'}</h2>
  <div class="rows">
  ${rows.join('\n  ')}
  </div>
${cards.length ? `  <div class="two">${cards.join('\n  ')}</div>\n` : ''}${def.note ? `  <p class="note">${partnerEsc(def.note)}</p>\n` : ''}</div></section>
${terms.length ? `<!-- Terms & Conditions -->
<section class="part"><div class="wrap">
  <h2>Terms &amp; Conditions</h2>
  <div class="terms">${partnerList(terms)}</div>
</div></section>
` : ''}</main>
<!-- Footer -->
<footer class="foot"><div class="wrap">
  <div><p>HOF Partners is a trading name of Red Berry Consultancy LLC</p><p>Commercial licence 739066</p></div>
  <div><p>1408, Opal Tower, Burj Khalifa Blvd</p><p>Business Bay, Dubai</p></div>
  <div><p><a href="tel:+971545424854">+971 54 542 4854</a></p><p><a href="mailto:info@hof-partners.com">info@hof-partners.com</a></p></div>
</div></footer>
</body>
</html>
`;
}
const partnerServiceOf = (id) => PARTNER_SERVICES.find(s => s.id === id);
// Every template's page: a service's own, a bundle's with each service and what it includes.
const partnerPageDefs = () => [...PARTNER_BUNDLES.map(b => ({...b, price:b.services.reduce((n, id) => n + partnerServiceOf(id).price, 0),
  groups:b.services.map(id => { const s = partnerServiceOf(id); return {name:s.name, lines:s.items.map(i => i[1])}; })})), ...PARTNER_SERVICES];
/* A quote from before pages, written as a page: the services it had, each with its price, and its own terms. `text(html)` → its lines. */
function partnerPageOf(q, text, money){
  const items = q.items || [], one = items.length === 1;   // with one service its price is the Payment Plan's
  return partnerPage({name:q.title || (one ? items[0].name : 'Quotation'), lead: text(q.description).join(' ') || 'The work we agreed, on one page.',
    groups:items.map(it => ({name:it.name, price: one ? '' : money(it), lines:[...text(it.description), ...((it.milestones || []).length > 1 ? it.milestones.map(m => m.name).filter(Boolean) : [])]})), terms:text(q.terms)});
}
const PARTNER_FILE = (id) => `file:partners-${id}`;
const partnerFiles = () => Object.fromEntries(partnerPageDefs().map(d => [PARTNER_FILE(d.id), {path:`assets/quotes/partners/${d.id}.html`, name:`${d.name}.html`}]));
/* The branch's quote templates: every page above with a One-Time Payment. `have`: the ones it has already, kept; codes go on from theirs. */
const withPartnerTemplates = (have) => partnerPageDefs().filter(d => !have.some(t => t.id === `qt-p-${d.id}`)).reduce((list, d) => [...list, {id:`qt-p-${d.id}`, code:nextTemplateCode(list), name:d.name, pageId:PARTNER_FILE(d.id), fileName:`${d.name}.html`, pageEdits:{},
  subtotal:d.price, vatRate:QUOTE_VAT_RATE, currency:'AED', discount:{type:'amount', value:0}, payment:newPaymentPlan({paymentType:'one-time'}), createdBy:'System', createdAt:new Date(2026, 11, 29, 10, 0)}], have);
Object.assign(window, {partnerPageDefs, partnerPageOf, partnerFiles, withPartnerTemplates});
