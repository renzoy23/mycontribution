import React from 'react'
import Carousel from './Carousel'
import RichText from './RichText'
import { featured, quickLinks } from '../data/site'

const linkProps = href => href.startsWith('https://www.sss.gov.ph') ? {} : { target: '_blank', rel: 'noopener noreferrer' }

// Gray band holding the quick-link cards (pulled up over the banner) and the featured carousel.
export default function QuickLinks() {
  return <div className="bg-[#e5e5e5]">
    <div className="wrap pb-10 pt-10 sm:pt-0">
      <ul className="relative z-[8] mx-auto grid gap-[15px] sm:-mt-[60px] sm:w-[80%] sm:grid-cols-2 sm:gap-[2%] md:w-[70%] lg:-mt-[76px] lg:w-full lg:grid-cols-4 lg:gap-[1%] wide:gap-[3%] wide:px-[1.5%]">
        {quickLinks.map(q => <li key={q.href} className="mb-0 sm:mb-[2%] lg:mb-[30px]">
          <a href={q.href} {...linkProps(q.href)} className="flex h-full items-center justify-center gap-[13px] rounded-[27px] bg-white/[.98] px-5 py-[25px] text-center shadow-[0_4px_29px_-6px_rgba(0,0,0,.25)] transition-shadow hover:shadow-[0_6px_32px_-6px_rgba(0,94,148,.45)] sm:min-h-[153px] lg:h-[165px] lg:items-start lg:justify-start lg:px-[25px] lg:py-[35px] lg:text-left">
            <img src={q.icon} alt="" className="w-[60px] shrink-0 lg:w-[75px]" />
            <span className="text-[18px] leading-[1.2] text-brand"><RichText text={q.title} /></span>
          </a>
        </li>)}
      </ul>

      <Carousel label="Featured announcements" items={featured} interval={7000} className="mt-[15px] lg:mt-0" renderItem={f =>
        <div className="relative flex h-[250px] flex-col justify-end overflow-hidden rounded-[20px] bg-cover bg-[50%_35%] bg-no-repeat sm:h-[300px] md:h-[350px] lg:h-[450px] lg:justify-center lg:bg-[0%_50%] xl:h-[514px] xl:bg-center"
          style={{ backgroundImage: `url(${f.image})` }}>
          <div className="w-full bg-black/[.37] px-5 py-2.5 text-center sm:text-left lg:bg-transparent lg:px-[5%] xl:px-[5%]">
            <div className="text-[20px] leading-none text-white lg:w-[435px] lg:text-[40px] lg:leading-[1.2] lg:text-brand xl:w-[480px]"><RichText text={f.title} /></div>
            <div className="mt-1 text-[14px] text-white lg:mt-[5px] lg:w-[400px] lg:text-[17px] lg:text-brand xl:w-[480px]">
              <p><RichText text={f.desc} /></p>
              <a href={f.action[1]} {...linkProps(f.action[1])} className="btn-blue mt-2 !text-[13px] lg:mt-5 lg:!text-[17px]">{f.action[0]}</a>
            </div>
          </div>
        </div>} />
    </div>
  </div>
}
