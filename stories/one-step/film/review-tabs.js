import kit from './media/clean-convert.jpg'
import wipe from './media/tabs/kitchen-2.jpg'
import cat from './media/cover/wx-direct.jpg'
import runner from './media/tabs/video-replicate-3x.webp'
import closeup from './media/cover/clean-click.jpg'
import sky from './media/tabs/orbital-sky.webp'

// Portfolio examples. Frame ratios and metrics illustrate the Tab proposal.
const creatives=[
  {
    name:'清洁套装',src:kit,ratio:'9/16',featured:true,
    title:'看完抹布擦掉油渍，再看看套装里的几样工具各该怎么用',
    stats:['1.92%','6.35%','36,900'],hook:'先解释清洁用途，再展示套装内容',
    reason:'前后对照给出效果，紧接着展示厨房使用场景，套装里的每件工具都有了对应的用途。',
    keep:'保留效果对照接套装展示的顺序。',next:'把套装陈列换成逐件上手，每件标明清洁位置。'
  },
  {
    name:'灶台实测',src:wipe,ratio:'16/9',
    title:'刚擦完灶台就换到油烟机，看看同一块抹布擦过后的样子',
    stats:['2.68%','5.47%','39,400'],hook:'用同一个动作连接两个清洁场景',
    reason:'抹布从灶台划出画面，再从油烟机的同一侧划入，切换场景时视线仍能跟着手走。',
    keep:'保留同一方向的擦拭动作。',next:'把第二个场景换成灶台边角，展示缝隙清洁。'
  },
  {
    name:'猫咪短剧',src:cat,ratio:'1',featured:true,
    title:'猫咪在箱边停了一拍才起跳，点开这集就能看到它怎么落地',
    stats:['2.83%','5.88%','55,800'],hook:'剧照和观看入口指向同一集',
    reason:'跳箱片段和本集入口紧挨着，观众可以认出点进去将继续看的故事。',
    keep:'保留起跳前的短暂停顿。',next:'换成猫咪钻纸袋的片段，同步替换入口剧照。'
  },
  {
    name:'奔跑转场',src:runner,ratio:'4/3',
    title:'跑过同一条街，衣着和时间都变了',
    stats:['2.56%','5.12%','32,800'],hook:'让同一个步伐串起两段时间',
    reason:'人物的位置和跑步方向保持一致，观众能直接看到服装与街景的变化。',
    keep:'在脚步落地的一刻切换场景。',next:'用清晨和傍晚的光线变化表现时间流逝。'
  },
  {
    name:'台面试擦',src:closeup,ratio:'3/4',
    title:'同一块抹布换了几种台面试擦，看看哪种表面更容易去油',
    stats:['3.18%','4.25%','48,600'],hook:'擦完立即给出适用材质',
    reason:'抹布离开画面时，字幕接上适用材质，方便观众判断自家台面能否使用。',
    keep:'保留擦拭收尾与点击提示出现的时机。',next:'把片尾的厨房全景换成玻璃和不锈钢特写。'
  },
  {
    name:'星际预告',src:sky,ratio:'16/9',featured:true,
    title:'从一束微光拉远，看到整片星系',
    stats:['2.91%','5.61%','47,400'],hook:'用景别变化揭开故事背景',
    reason:'开场的光点在镜头拉远后成为星系的一部分，正片入口随全景出现。',
    keep:'保留第一束光和片尾全景的呼应。',next:'让一艘飞船掠过前景，给星系增加尺度参照。'
  }
]

export function setupCreativeTabs(panel){
  const strip=panel.querySelector('.creative-strip')
  const detail=panel.querySelector('.creative-detail')
  const preview=detail.querySelector('img')
  function select(item,selected){
    for(const button of strip.children)button.setAttribute('aria-pressed',button===selected)
    preview.src=item.src
    preview.style.aspectRatio=item.ratio
    detail.querySelector('b').textContent=item.title
    const stats=detail.querySelector('.creative-stats')
    stats.replaceChildren(...item.stats.map((value,i)=>{
      const metric=document.createElement('span')
      const number=document.createElement('b')
      number.textContent=value
      metric.append(['点击率','点击转化率','曝光'][i],number)
      return metric
    }))
    stats.append('示例数据')
    for(const key of ['hook','reason','keep','next'])detail.querySelector('.creative-'+key).textContent=item[key]
  }
  for(const item of creatives){
    const button=document.createElement('button')
    button.type='button'
    const image=new Image()
    image.alt=''
    image.loading='lazy'
    image.src=item.src
    image.style.aspectRatio=item.ratio
    button.append(image,item.name)
    if(item.featured){
      button.className='featured'
      button.setAttribute('aria-label',item.name+'，优秀素材')
    }
    button.onclick=()=>select(item,button)
    strip.append(button)
  }
  select(creatives[0],strip.firstElementChild)
}
