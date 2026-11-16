import React from 'react'
import { services } from '../data/site'

const linkProps = href => href.startsWith('https://www.sss.gov.ph') ? {} : { target: '_blank', rel: 'noopener noreferrer' }

export default function Services() {
  return <section id="services" aria-labelledby="services-heading" className="bg-white">
    <div className="wrap py-10">
      <h2 id="services-heading" className="section-title">How can SSS help you?</h2>
      <ul className="grid gap-y-[30px] sm:grid-cols-2 sm:gap-x-[2%] lg:grid-cols-3 lg:gap-x-[2%] wide:gap-x-[4%]">
        {services.map(s => <li key={s.title} className="flex flex-col">
          <img src={s.image} alt="" loading="lazy" className="block h-[200px] w-full rounded-t-[27px] bg-brand object-cover" />
          <div className="flex flex-1 flex-col rounded-b-[27px] bg-brand-pale p-[18px]">
            <h3 className="mb-2.5 text-[16px] font-bold leading-[1.2] lg:min-h-[43px] lg:text-[18px] wide:min-h-0">
              <a href={s.href} {...linkProps(s.href)} className="text-brand hover:underline">{s.title}</a>
            </h3>
            <p className="flex-1 text-[13px] text-ink">{s.description}</p>
            <div><a href={s.href} {...linkProps(s.href)} className="btn-site mt-[15px] text-center lg:px-5 lg:text-[15px] wide:px-[45px] wide:text-[17px]">{s.action}</a></div>
          </div>
        </li>)}
      </ul>
    </div>
  </section>
}
