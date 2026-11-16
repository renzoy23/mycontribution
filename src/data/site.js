// Official public destinations are intentionally external: this UI does not process SSS credentials.
const base = 'https://www.sss.gov.ph'
export const officialLogin = 'https://sso.sss.gov.ph/sso/auth/redirect'
export const officialSearch = `${base}/`
export const whistleblowing = {
  href: `${base}/whistleblowing-portal/`,
  icon: `${base}/wp-content/uploads/2025/08/icon-GCG-Whistleblowing-Portal.png`,
}

// Mirrors the live primary menu (three levels). Top-level `href` is used by the footer;
// in the header, items with `children` act as dropdown toggles like the source's href="#".
const l = (label, href, children) => ({ label, href, ...(children && { children }) })

export const navItems = [
  l('About SSS', `${base}/the-sss-mandate/`, [
    l('The SSS Mandate', `${base}/the-sss-mandate/`),
    l('Social Security Commission', `${base}/ss-commission/`),
    l('Management Directory', `${base}/management-directory/`),
    l('Citizen’s Charter', `${base}/wp-content/uploads/2026/07/2026-SSS-Citizens-Charter-1st-Edition-External-Services.pdf`),
    l('Annual Reports', `${base}/sss-annual-reports/`),
  ]),
  l('Membership & Coverage', `${base}/become-an-sss-member/`, [
    l('Become an SSS Member', `${base}/become-an-sss-member/`),
    l('Compulsory Coverage', `${base}/compulsory-coverage/`, [
      l('Employers', `${base}/employer-er/`),
      l('Employees', `${base}/employees/`),
      l('Household Employers', `${base}/household-employer/`),
      l('Kasambahay', `${base}/kasambahay`),
      l('Self-Employed', `${base}/self-employed/`),
      l('Overseas Filipino Workers (OFWs)', `${base}/ofw-member/`),
    ]),
    l('Voluntary Coverage', `${base}/voluntary-coverage/`, [
      l('Voluntary Members', `${base}/voluntary-member/`),
      l('Non-working Spouse', `${base}/non-working-spouse/`),
    ]),
    l('SSS for Filipinos Abroad', `${base}/sss-for-filipinos-abroad/`, [
      l('Know about the OFW Coverage Program', `${base}/ofw-member/`),
      l('Check the Bilateral Social Security Agreements', `${base}/bilateral-agreements/`),
      l('Continuing SSS Membership as an Immigrant', `${base}/voluntary-member/`),
      l('Get a Pension Account Abroad', `${base}/pension-account/`),
    ]),
    l('Pay Contributions', `${base}/pay-contribution/`, [
      l('SSS Payment Channels', `${base}/sss-payment-channels/`),
    ]),
    l('SSS Contribution Table', `${base}/sss-contribution-table/`),
    l('MySSS Pension Booster', `${base}/mysss-pension-booster/`),
    l('MySSS Card', `${base}/mysss-card/`),
  ]),
  l('News', `${base}/news-and-updates/`),
  l('Benefits', `${base}/benefits/`, [
    l('Social Security Benefits', `${base}/benefits/`, [
      l('Sickness', `${base}/sickness-benefit/`),
      l('Maternity', `${base}/maternity-benefit/`),
      l('Disability', `${base}/disability-benefit/`),
      l('Retirement', `${base}/retirement-benefit/`),
      l('Death', `${base}/death-benefit/`),
      l('Funeral', `${base}/funeral-benefit/`),
      l('Unemployment', `${base}/unemployment-benefit/`),
    ]),
    l('Employees’ Compensation Program', `${base}/employees-compensation-program/`),
  ]),
  l('Loans', `${base}/loans/`, [
    l('Member Loans', `${base}/loans/`, [
      l('Salary Loan', `${base}/salary-loan/`),
      l('SSS LoanLite', `${base}/sss-loanlite/`),
      l('Calamity Loan', `${base}/calamity-loan/`),
      l('Emergency Loan Program', `${base}/sss-emergency-loan-program/`),
      l('Pension Loan Program', `${base}/new-pension-loan-retiree/`),
      l('Conso Loan Program', `${base}/sss-conso-loan-program/`),
      l('Option to Sell Shares of Stocks Program', `${base}/option-to-sell/`),
    ]),
    l('Pay Loans', `${base}/pay-loans/`),
  ]),
  l('Laws & Circulars', `${base}/sss-circulars/`, [
    l('Social Security Laws', `${base}/social-security-laws/`),
    l('SSS Circulars', `${base}/sss-circulars/`),
    l('SSC Rules of Procedure', `${base}/ssc-rules-of-procedure/`),
  ]),
  l('Opportunities', `${base}/jobsatsss/`, [
    l('Public Bidding', `${base}/bidding_category/invitation-to-bid/`),
    l('Small Value Procurement', `${base}/svp_office/main-office/?_sfm_category=Request%20for%20Quotation`),
    l('Assets for Sale/Lease', `${base}/assets_for_sale/`),
    l('Properties Available for Sale', `${base}/acquired_assets/`),
    l('Careers', `${base}/jobsatsss/`),
  ]),
  l('Contact Us', `${base}/contact-us/`),
]

// Homepage carousel slides. In `title`, `**text**` is bold and `\n` is a line break.
const upload = path => `${base}/wp-content/uploads/${path}`
export const banners = [
  { image: upload('2026/09/69th-banner-web2.png'), title: '**Celebrating 69 years of social security**', desc: 'Check out the SSS 69th Anniversary Supplement',
    primary: ['Read more', upload('2026/09/69th-SSS-Anniversary-Supplement.pdf')] },
  { image: upload('2026/08/Banner-Landing-Loanlite.png'), title: '**SSS LoanLite**', desc: 'Short-term financial support, now more convenient and accessible',
    primary: ['Read more', `${base}/sss-loanlite/`], secondary: ['How to Apply', 'https://uniondigitalbank.io/en/faqs/ud-sss-loanlite-how-to-apply'] },
  { image: upload('2025/12/Banner-ELP-scaled.jpg'), title: '**SSS Emergency Loan Program**', desc: 'Tulong pinansyal para sa mga apektadong miyembro sa panahon ng pambansang kalamidad',
    primary: ['Learn More', `${base}/sss-emergency-loan-program/`], secondary: ['Apply Now', officialLogin] },
  { image: upload('2025/10/mysss-card-banner3a.png'), title: '**Get the MySSS Card**', desc: 'Your new SSS functional ID and Bank account in one.',
    primary: ['Learn More', `${base}/mysss-card/`], secondary: ['Apply Now', officialLogin] },
  { image: upload('2024/09/Website-Banner-OFW-scaled.jpg'), title: 'Basta SSS member,\nbawat **OFW protektado.**', desc: 'May maaasahan, nasaan man sa mundo.',
    primary: ['Learn More', `${base}/sss-for-filipinos-abroad/`], secondary: ['Get an SS Number', 'https://member.sss.gov.ph/members/rcsmi/crosscontext/crossContextUtil.jsp?urlRedirect=https://member.sss.gov.ph/members/rcsmi/main.html&Portal_Role=RCS_WBREG&Portal_User_Id=WEB'] },
  { image: upload('2024/09/Website-Banner-Sep-12-2024-01-scaled.jpg'), title: 'Need fast, affordable and secure\n**PENSION LOAN?**', desc: "Online lang 'yan sa MySSS!",
    primary: ['Learn More', `${base}/pension-loan-first-time-applicants/`], secondary: ['Apply Now', 'https://member.sss.gov.ph'] },
  { image: upload('2024/09/Website-Banner-Sep-12-2024-02-scaled.jpg'), title: '**Annual Confirmation of Pensioners**', desc: 'Tuloy-tuloy ang tanggap ng pension, kapag sa ACOP ay nakatugon.',
    primary: ['Learn More', `${base}/comply-to-the-acop-program/`], secondary: ['Comply Now', 'https://www.facebook.com/MYSSSPH/posts/pfbid0iPLWdve2j82RRq8abcwVH9iNYZfVP6M9hofiv5R7mTTrggkkzNT4dNSeb8CTJCeel'] },
  { image: upload('2024/09/Website-Banner-Sep-12-2024-03-scaled.jpg'), title: 'Need a\n**SALARY LOAN?**', desc: "Online lang 'yan sa MySSS!",
    primary: ['Learn More', `${base}/salary-loan/`], secondary: ['Apply Now', 'https://member.sss.gov.ph'] },
  { image: upload('2024/11/WEB-BANNER-TOTP-scaled.jpg'), title: 'Setup your\n**Time-based One Time Password**', desc: 'to enhance your My.SSS account protection',
    primary: ['Learn How', `${base}/totp-setup/`], secondary: ['Create your TOTP', 'https://member.sss.gov.ph'] },
  { image: upload('2025/02/Website-Banner-PNB-Pension.png'), title: 'Get a\n**Pension Account** abroad', desc: 'Available for overseas Filipinos, former Filipinos with acquired foreign citizenship, and foreign nationals',
    secondary: ['Learn How', `${base}/pension-account/`] },
  { image: upload('2024/06/WEB-BANNER-Pension-Booster01.png'), title: '**Are you future ready?**', desc: 'Start your journey to financial freedom with MySSS Pension Booster!',
    primary: ['Learn more', `${base}/mysss-pension-booster/`], secondary: ['Enroll via My.SSS', 'https://member.sss.gov.ph'] },
]


// "Online" quick links that overlap the bottom of the banner (section1 on the source).
export const quickLinks = [
  { title: 'Create a **My.SSS** account or login', icon: upload('2022/01/register.png'), href: `${base}/register-to-mysss/` },
  { title: 'Apply for an **SS Number**\n**Online**', icon: upload('2022/01/apply-sss-number.png'), href: 'https://member.sss.gov.ph/members/rcsmi/crosscontext/crossContextUtil.jsp?urlRedirect=https://member.sss.gov.ph/members/rcsmi/main.html&Portal_Role=RCS_WBREG&Portal_User_Id=WEB' },
  { title: 'Check out the **Pension Calculator**', icon: upload('2024/09/pension-calc.png'), href: `${base}/pension-calculator/` },
  { title: 'Submit\n**ACOP Compliance**', icon: upload('2026/01/ACOP-facial-icon.png'), href: 'https://member.sss.gov.ph/member/acopPhilsys/acop' },
]

export const featured = [
  { image: upload('2025/10/Banner-Pension-Reform02.png'), title: '**SSS rolls out historic Pension Reform Program**',
    desc: '"We\'ve heard the clamor for higher pensions loud and clear." - SSS President Robert Joseph M. De Claro',
    action: ['Read the SSS Press Statement', upload('2025/07/Pension-Reform-Press-Statement.pdf')] },
  { image: upload('2022/03/sss4-1.png'), title: 'Simple na lang ang **ACOP**',
    desc: 'Maaari nang mag-comply ang mga pensiyonado via **email o video conference**. Hindi na kinakailangang lumabas pa ng bahay para siguradong safe sila.',
    action: ['Alamin kung papaano', `${base}/comply-to-the-acop-program/`] },
]

export const services = [
  { title: 'Become an SSS Member', image: upload('2026/10/Become-an-SSS-Member.png'), href: `${base}/become-an-sss-member/`, action: 'Learn More',
    description: "It pays to be an SSS member. Read about the SSS Coverage program and know the type of membership that's right for you." },
  { title: 'SSS for Filipinos Abroad', image: upload('2026/10/SSS-for-Filipinos-Abroad.png'), href: `${base}/sss-for-filipinos-abroad/`, action: 'Learn More',
    description: "Your SSS membership continues even when you're residing abroad - whether you're an overseas Filipino worker, or a permanent resident of another country." },
  { title: 'Be a Contribution Subsidy Provider', image: upload('2026/10/Be-CSPP-Provider.png'), href: 'https://employer.sss.gov.ph/employer/rcscsp/pages/csp_web_index.jsp', action: 'Apply',
    description: 'Through your partnership, subsidize SSS contributions for self-employed, land-based Overseas Filipino workers and voluntary members.' },
  { title: 'Pay Contributions and Loans', image: upload('2022/02/Pay-contributions-and-loans.jpg'), href: `${base}/pay-contributions-and-loans/`, action: 'Learn More',
    description: "Regular payment of contributions is essential to qualify for SSS benefits and loans. Here's how and where you can make your SSS payments." },
  { title: 'Apply for a Benefit or Loan', image: upload('2026/10/Apply-for-a-benefit-or-loan.png'), href: `${base}/benefits/`, action: 'Learn More',
    description: "We're here for you and your family. Know if you're qualified for an SSS benefit or loan, the requirements you need to prepare, and how to apply, wherever you are." },
  { title: 'Visit an SSS Branch', image: upload('2025/03/Branch-Operating-Hours.jpg'), href: 'https://member.sss.gov.ph/member/sss/branchloc', action: 'Find an SSS Branch',
    description: 'Check out the list of SSS branches and service offices, here and abroad, to find one near you.' },
]

export const bulletin = [
  { image: upload('2025/05/WhatsNew-InfoMats-Survey.png'), title: 'Help Us Serve You Better!', href: 'https://forms.office.com/r/trFNCEJ0AE', action: 'Answer our survey',
    description: "We're working to improve how we communicate SSS programs and services. Share your thoughts on our information materials, collaterals, and social media channels - your feedback matters!" },
  { image: upload('2026/04/whats-new-relief.png'), title: 'SSS responds to economic challenges with expanded relief programs, ₱60B in support for members and pensioners.', action: 'Read more',
    href: `${base}/news-and-updates/sss-responds-to-economic-challenges-with-expanded-relief-programs-%E2%82%B160b-in-support-for-members-and-pensioners/`,
    description: 'SSS is strengthening access to its existing programs in response to rising energy costs, inflationary pressures, and the broader economic impact of ongoing geopolitical tensions in the Middle East.' },
  { image: upload('2024/12/WhatsNew-2025-Contri-Sched.png'), title: 'The updated SSS Contribution Table will take effect on January 1, 2025.', href: `${base}/sss-contribution-table/`, action: 'Check the 2025 Contribution Tables',
    description: 'Stay informed and ensure accurate contributions for the year ahead. Read SSS Circulars 2024-006 to 010 for the full details.' },
]

// "Need something else?" tiles: [label, href, icon]
export const resources = [
  ['Download forms and applications', `${base}/download-forms-and-electronic-applications/`, upload('2022/04/download-forms1.png')],
  ['Apply for your MySSS Card', officialLogin, upload('2026/01/myssscardicon3.png')],
  ['Download the MySSS Mobile App', `${base}/download-the-sss-mobile-app-2/`, upload('2026/03/download-mobile-app.png')],
  ['Citizens Charter', `${base}/wp-content/uploads/2026/07/2026-SSS-Citizens-Charter-1st-Edition-External-Services.pdf`, upload('2022/04/CC-icon.png')],
  ['Member Rewards', `${base}/mysss-perks/`, upload('2024/09/MySSS-Perks.png')],
  ['SSS Learning Hub', `${base}/discover-sss-learning/`, upload('2026/09/DiSSScover-icon.png')],
  ['Register to Live Sessions', `${base}/public-webinars/`, upload('2026/09/register-logo-1.jpg')],
  ['Join the SSS workforce', `${base}/employment-opportunities/`, upload('2025/02/EMPOPP-LOGO.png')],
  ['Contact Us', `${base}/contact-us/`, upload('2024/10/Contact-Us.png')],
]

// Agency footer seals after the SSS mark: [alt, href, image]
export const agencySeals = [
  ['Transparency Seal', `${base}/transparency-seal/`, upload('2022/01/ft2.png')],
  ['Corporate Governance', `${base}/corporate-governance/`, upload('2022/01/ft3.png')],
  ['PhilGeps', 'https://www.philgeps.gov.ph/', upload('2022/01/ft5.png')],
]

export const socialLinks = [
  ['Facebook', 'https://www.facebook.com/MYSSSPh', upload('2024/09/social1.png')],
  ['Instagram', 'https://instagram.com/mysssph', upload('2024/09/social2.png')],
  ['Youtube', 'https://www.youtube.com/MySSSPH', upload('2024/09/social3.png')],
  ['Twitter', 'https://twitter.com/MYSSSPH', upload('2024/09/social4.png')],
  ['TikTok', 'https://www.tiktok.com/@mysssph', upload('2024/09/social5.png')],
  ['Viber', 'https://vb.me/edd3a0', upload('2024/09/viber.png')],
  ['Spotify', 'https://open.spotify.com/show/4nnyc1CL35hRXO63IgQouH', upload('2025/01/social6.png')],
]

export const govFooter = {
  seal: upload('2026/06/seal-govph.png'),
  foi: { href: 'https://foi.gov.ph/en/agencies/sss/', image: upload('2026/06/FOI-logo.png') },
  privacy: { href: `${base}/data-privacy-notice/`, image: upload('2026/06/icon-SSS-DPSeal-exp2027.png') },
  aboutLinks: [
    ['GOV.PH', 'https://www.gov.ph/'],
    ['Open Data Portal', 'https://data.gov.ph/index/home'],
    ['Official Gazette', 'https://www.officialgazette.gov.ph/'],
  ],
  governmentLinks: [
    ['Office of the President', 'https://op-proper.gov.ph/'],
    ['Office of the Vice President', 'https://ovp.gov.ph/'],
    ['Senate of the Philippines', 'https://www.senate.gov.ph/'],
    ['House of Representatives', 'https://www.congress.gov.ph/'],
    ['Supreme Court', 'https://sc.judiciary.gov.ph/'],
    ['Court of Appeals', 'https://ca.judiciary.gov.ph/'],
    ['Sandiganbayan', 'https://sb.judiciary.gov.ph/'],
    ['GCG Whistleblowing Portal', 'https://whistleblowing.gcg.gov.ph/'],
  ],
}