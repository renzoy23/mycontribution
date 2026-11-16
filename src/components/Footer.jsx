import React from 'react'
import { BrandMark } from './Brand'
import { agencySeals, govFooter, socialLinks } from '../data/site'

const external = { target: '_blank', rel: 'noopener noreferrer' }
const seal = 'h-[49px] w-auto lg:h-[60px] xl:h-[70px] wide:h-20'
const label = 'mb-2 text-[11px] font-bold uppercase text-[#505050]'
const body = 'text-[12px] leading-[18px] text-[#505050]'
const link = 'text-[12px] leading-[19.2px] text-[#292828] hover:underline'

function LinkList({ links }) {
  return <ul>{links.map(([name, href]) => <li key={name}><a href={href} {...external} className={link}>{name}</a></li>)}</ul>
}

export default function Footer() {
  return <footer>
    {/* Agency footer */}
    <div className="bg-brand-pale/[.98]">
      <div className="wrap grid gap-[30px] py-[30px] text-center text-[11px] text-ink md:grid-cols-[44%_28%_20%] md:gap-[4%] md:text-left md:text-[12px]">
        <div>
          <ul className="mb-2.5 flex flex-wrap items-center justify-center gap-2.5 md:justify-start">
            <li><a href="/" aria-label="Social Security System"><BrandMark className={seal} /></a></li>
            {agencySeals.map(([alt, href, img]) => <li key={alt}><a href={href} {...external}><img src={img} alt={alt} loading="lazy" className={seal} /></a></li>)}
          </ul>
          <div>SSS Building East Avenue, Diliman, Quezon City, Philippines</div>
        </div>
        <div>
          <div className="mb-[15px] text-[12px] font-bold text-brand md:text-[14px]">For inquiries and concerns:</div>
          SSS Hotline: 1455<br />Email: usssaptayo@sss.gov.ph
        </div>
        <div>
          <div className="mb-[15px] text-[12px] font-bold text-brand md:text-[14px]">Follow Us On:</div>
          <ul className="flex flex-wrap justify-center md:justify-start">
            {socialLinks.map(([name, href, img]) => <li key={name}><a href={href} {...external}><img src={img} alt={name} loading="lazy" /></a></li>)}
          </ul>
        </div>
      </div>
    </div>

    {/* Government footer */}
    <div className="bg-[#ebebeb]">
      <div className="mx-auto grid w-[70%] gap-12 py-10 md:grid-cols-[3fr_4fr_3fr_2fr] md:gap-6">
        <div className="flex flex-col items-center text-center">
          <img src={govFooter.seal} alt="Republic of the Philippines Seal" loading="lazy" className="mb-2 w-[120px]" />
          <p className="mb-1 text-[11px] font-bold uppercase leading-[1.1] text-[#505050]">Republic of the Philippines</p>
          <p className={body}>All content is in the public domain unless otherwise stated.</p>
        </div>
        <div className="flex flex-col gap-2.5">
          {[[govFooter.foi, 'Freedom of Information Logo', 'w-20', 'Freedom of Information', 'Learn more about the Executive Order No. 2 - the order implementing Freedom of Information in the Philippines.'],
            [govFooter.privacy, 'Data Privacy Policy Seal', 'w-[60px]', 'Data Privacy Policy', 'Learn how SSS manages and safeguards your personal data.']]
            .map(([item, alt, w, title, text]) => <div key={title} className="mb-2 flex items-center gap-5">
              <a href={item.href} {...external} className="flex w-[60px] shrink-0 justify-center"><img src={item.image} alt={alt} loading="lazy" className={`${w} max-w-none`} /></a>
              <div><p className={label}>{title}</p><p className={body}>{text}</p></div>
            </div>)}
        </div>
        <div>
          <p className={label}>About GovPH</p>
          <p className={`${body} mb-5`}>Learn more about the Philippine government, its structure, how government works and the people behind it.</p>
          <LinkList links={govFooter.aboutLinks} />
        </div>
        <div>
          <p className={label}>Government Links</p>
          <LinkList links={govFooter.governmentLinks} />
        </div>
      </div>
    </div>

    <div className="bg-brand-pale/[.98]">
      <div className="wrap py-5 text-center text-[11px] text-ink md:py-[30px] md:text-[12px]">
        SSS Copyright © 2024 <a href="https://www.sss.gov.ph/terms-of-service/" {...external} className="text-brand hover:underline">Terms of Service</a>
        {/* Required project disclosure (see README): this page is a UI study, not the official site. */}
        <p className="mt-1.5 text-[11px] text-[#6b6b6b]">Independent UI study, not the official SSS website. Official site: <a href="https://www.sss.gov.ph/" {...external} className="text-brand underline">www.sss.gov.ph</a></p>
      </div>
    </div>
  </footer>
}
