import React from 'react'
import Carousel from './Carousel'
import RichText from './RichText'
import { banners } from '../data/site'

const linkProps = href => href.startsWith('https://www.sss.gov.ph') ? {} : { target: '_blank', rel: 'noopener noreferrer' }

function Slide({ b }) {
  return <div className="relative flex h-[300px] items-center bg-cover bg-[75%_50%] bg-no-repeat sm:h-[400px] md:h-[550px] md:bg-center" style={{ backgroundImage: `url(${b.image})` }}>
    {/* The source darkens the photo and centers white text on small screens. */}
    <div className="absolute inset-0 bg-black/40 md:hidden" />
    <div className="relative mx-auto w-[80%] text-center md:text-left">
      <div className="text-[20px] leading-[1.2] text-white sm:text-[25px] md:w-[60%] md:text-[40px] md:text-brand"><RichText text={b.title} /></div>
      <p className="mt-1 text-[15px] text-white md:w-[45%] md:text-[17px] md:text-brand">{b.desc}</p>
      <div className="mt-[5px] md:mt-5">
        {b.primary && <a href={b.primary[1]} {...linkProps(b.primary[1])} className="btn-white mr-[5px] mt-[5px] md:mr-2.5">{b.primary[0]}</a>}
        {b.secondary && <a href={b.secondary[1]} {...linkProps(b.secondary[1])} className="btn-blue mt-[5px]">{b.secondary[0]}</a>}
      </div>
    </div>
  </div>
}

export default function BannerCarousel() {
  return <Carousel label="Featured SSS programs" items={banners} renderItem={b => <Slide b={b} />} />
}
