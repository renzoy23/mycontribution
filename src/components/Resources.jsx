import React from 'react'
import { resources } from '../data/site'

const linkProps = href => href.startsWith('https://www.sss.gov.ph') ? {} : { target: '_blank', rel: 'noopener noreferrer' }
const tile = 'h-[117px] rounded-[27px] border border-brand sm:h-[155px] lg:h-[240px]'

// "Need something else?" grid (section4 on the source).
export default function Resources() {
  return <section aria-labelledby="resources-heading" className="bg-white">
    <div className="wrap py-10">
      <ul className="grid gap-[15px] sm:grid-cols-2 sm:gap-[2%] sm:gap-y-[15px] lg:grid-cols-5 lg:gap-[2%] lg:gap-y-[2vw] wide:gap-y-[26px]">
        <li className={`${tile} flex items-center justify-center bg-brand px-5 text-center text-[18px] font-bold leading-[1.2] text-white lg:justify-start lg:px-[30px] lg:text-left lg:text-[25px] wide:text-[28px]`}>
          <h2 id="resources-heading" className="lg:mb-auto lg:mt-[35px] wide:mt-[45px]">Need something else?</h2>
        </li>
        {resources.map(([label, href, icon]) => <li key={label} className={tile}>
          <a href={href} {...linkProps(href)} className="flex h-full flex-col items-center justify-center rounded-[27px] px-[15px] text-center text-brand transition-colors hover:bg-brand-pale/50 lg:justify-start lg:px-[30px] lg:pt-[55px] xl:px-5">
            <img src={icon} alt="" loading="lazy" className="h-10 w-auto sm:h-[50px] lg:h-[60px]" />
            <span className="mt-2.5 text-[14px] font-bold leading-[1.2] lg:text-[18px]">{label}</span>
          </a>
        </li>)}
      </ul>
    </div>
  </section>
}
