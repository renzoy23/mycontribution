import React from 'react'
import Carousel from './Carousel'
import { bulletin } from '../data/site'

const linkProps = href => href.startsWith('https://www.sss.gov.ph') ? {} : { target: '_blank', rel: 'noopener noreferrer' }

// Numbered square pager, from the source's .owl-news .owl-dot counter styling.
function Pager(index, go) {
  return <div className="mt-2.5 flex justify-center gap-1.5 md:justify-end">
    {bulletin.map((_, i) => <button key={i} type="button" onClick={() => go(i)} aria-label={`Show item ${i + 1}`} aria-current={i === index}
      className={`rounded-[3px] px-2.5 py-[5px] text-[13px] font-bold leading-none text-white ${i === index ? 'bg-brand-btn' : 'bg-brand-dot hover:bg-brand-btn/70'}`}>{i + 1}</button>)}
  </div>
}

export default function Bulletin() {
  return <section aria-labelledby="bulletin-heading" className="bg-brand-pale/[.98]">
    <div className="wrap py-10">
      <h2 id="bulletin-heading" className="section-title">Bulletin Board</h2>
      <Carousel label="Bulletin board" items={bulletin} interval={8000} renderDots={Pager} renderItem={b =>
        <div className="flex flex-col items-center gap-[15px] text-center md:flex-row md:items-start md:gap-[2%] md:text-left">
          <img src={b.image} alt="" loading="lazy" className="w-[300px] max-w-full rounded-[25px] md:w-[48%] lg:w-[30%]" />
          <div className="md:w-[50%] lg:w-[68%]">
            <h3 className="mb-2.5 text-[20px] font-bold leading-[1.2] md:text-[25px]"><a href={b.href} {...linkProps(b.href)} className="text-brand hover:underline">{b.title}</a></h3>
            <p className="text-[15px] text-ink md:text-[20px]">{b.description}</p>
            <a href={b.href} {...linkProps(b.href)} className="btn-site mt-[15px] !bg-brand-pink hover:!bg-[#e05868]">{b.action}</a>
          </div>
        </div>} />
    </div>
  </section>
}
