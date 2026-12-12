import {expect,test} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.beforeEach(async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'SpeechRecognition',{value:undefined,configurable:true})
    Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined,configurable:true})
    Object.defineProperty(window,'speechSynthesis',{value:undefined,configurable:true})
    Reflect.deleteProperty(window,'speechSynthesis')
    Reflect.deleteProperty(window,'SpeechSynthesisUtterance')
  })
  const user={id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',email:'reader@example.com',app_metadata:{},user_metadata:{}}
  await page.route('https://example.supabase.co/auth/v1/**',async route=>{
    const url = new URL(route.request().url())
    if(url.pathname.endsWith('/signup')) return route.fulfill({json:{user}})
    if(url.pathname.endsWith('/token')) return route.fulfill({json:{user,access_token:'test-token',refresh_token:'test-refresh',token_type:'bearer',expires_in:3600}})
    if(url.pathname.endsWith('/logout')) return route.fulfill({status:204})
    return route.fulfill({json:user})
  })
})

test('registration validates fields and submits to Auth',async({page})=>{
  await page.goto('/')
  await page.getByRole('button',{name:'Sign in',exact:true}).click()
  await page.getByRole('button',{name:'Create account',exact:true}).click()
  await page.getByLabel('Email').fill('invalid')
  await page.getByLabel('Password').fill('password-example')
  await page.getByRole('button',{name:'Create an account'}).click()
  expect(await page.getByLabel('Email').evaluate((el:HTMLInputElement)=>el.validity.typeMismatch)).toBe(true)
  await page.getByLabel('Email').fill('reader@example.com')
  await page.getByRole('button',{name:'Create an account'}).click()
  await expect(page.getByRole('status')).toContainText('Check your inbox')
})

test('login, upload, document tools, voice fallback and deletion',async({page})=>{
  const id='22222222-2222-4222-8222-222222222222'
  const item={id,name:'application.pdf',kind:'pdf',created_at:'2026-12-12'}
  const source='The application closes on 12 January.'
  let uploaded=false
  let history:{id:number,action:string,created_at:string,result:object}[]=[]
  await page.route('http://localhost:8000/**',async route=>{
    const method=route.request().method()
    const path=new URL(route.request().url()).pathname
    if(method==='OPTIONS')return route.fulfill({headers:{
      'Access-Control-Allow-Origin':'http://localhost:5173','Access-Control-Allow-Methods':'GET, POST, PUT, PATCH, DELETE',
      'Access-Control-Allow-Headers':'authorization,content-type',
    }})
    expect(route.request().headers().authorization).toBe('Bearer test-token')
    let body:object
    if(path==='/profile'&&method==='PUT')body=route.request().postDataJSON()
    else if(path==='/profile')body={name:'Reader',preferences:{language:'en',theme:'light',font:16,speed:1,reduced_motion:false}}
    else if(path==='/activity')body=history
    else if(path==='/screen')body={text:'The screenshot shows a Continue button.'}
    else if(path==='/speech/tamil'){
      expect(route.request().postDataJSON().text).toContain('விண்ணப்பிக்க')
      return route.fulfill({body:Buffer.from('RIFFtestWAVE'),contentType:'audio/wav',headers:{'Access-Control-Allow-Origin':'http://localhost:5173'}})
    }
    else if(path===`/documents/${id}`&&method==='PATCH'){
      item.name=route.request().postDataJSON().name
      body={name:item.name}
    }
    else if(path==='/documents'&&method==='POST'){uploaded=true;body={id,status:'ready'}}
    else if(path==='/documents')body=uploaded?[item]:[]
    else if(path.endsWith('/actions')){
      const input=route.request().postDataJSON()
      if(input.mode==='translate')expect(input.language).toBe('ta')
      body=input.mode==='translate'?{text:'விண்ணப்பிக்க கடைசி நாள் ஜனவரி 12.',language:'ta',source}
        :input.mode==='chat'?{text:'12 January',sources:[{id:1,page:1,text:source}]}
        :{text:'## Simplified explanation\n\n**Deadline**\n\n| Item | Date |\n| --- | --- |\n| Application | Jan 12 |\n\n- Submit once\n\n```text\nReceipt\n```\n\n<img src=x onerror=alert(1)>'}
      history=[{id:history.length+1,action:input.mode,created_at:item.created_at,result:body},...history]
    } else if(method==='DELETE'){
      uploaded=false;history=[]
      return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'http://localhost:5173'}})
    } else body={...item,status:'ready',permission:'private',pages:[{page:1,text:source}],history}

    await route.fulfill({json:body,headers:{'Access-Control-Allow-Origin':'http://localhost:5173'}})
  })
  await page.goto('/')
  await page.getByRole('button',{name:'Sign in',exact:true}).click()
  await page.getByLabel('Email').fill('reader@example.com')
  await page.getByLabel('Password').fill('password-example')
  await page.getByRole('button',{name:'Sign in',exact:true}).click()
  await expect(page.getByText('Welcome, Reader')).toBeVisible()
  const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze()
  expect(axe.violations.map(v=>v.id)).toEqual([])
  await page.getByRole('button',{name:'Go to documents'}).click()
  await page.getByLabel('Choose a document').setInputFiles({name:item.name,mimeType:'application/pdf',buffer:Buffer.from('%PDF-browser-test')})
  await page.getByRole('button',{name:'Upload and process'}).click()
  await expect(page.getByText('Document ready.')).toBeVisible()
  await expect(page.getByText('Read aloud is unavailable', {exact:false})).toBeVisible()
  for(const width of [1440,1152,960,768,720,375,320]){
    await page.setViewportSize({width,height:900})
    expect(await page.evaluate(()=>document.documentElement.scrollWidth),`reader at ${width}px`).toBeLessThanOrEqual(width)
  }
  await page.setViewportSize({width:1440,height:900})
  await page.getByRole('button',{name:'Simplify',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Simplified explanation'}).first()).toBeVisible()
  await expect(page.getByRole('table').first()).toBeVisible()
  await expect(page.locator('.result-markdown img')).toHaveCount(0)
  await expect(page.locator('.result-markdown strong').first()).toHaveText('Deadline')
  await expect(page.locator('.result-markdown pre').first()).toContainText('Receipt')
  await page.locator('details').first().locator('summary').click()
  await expect(page.locator('details table').first()).toBeVisible()
  await page.getByLabel('Action',{exact:true}).selectOption('translate')
  await page.getByLabel('Output language').selectOption('ta')
  await page.getByRole('button',{name:'Translate',exact:true}).click()
  await expect(page.locator('.result-markdown[lang=ta] p').filter({hasText:'விண்ணப்பிக்க கடைசி நாள் ஜனவரி 12.'}).first()).toBeVisible()
  await page.getByRole('button',{name:'Generate Tamil audio',exact:true}).first().click()
  await expect(page.locator('audio[controls]').first()).toBeVisible()
  await page.getByLabel('Action',{exact:true}).selectOption('chat')
  await expect(page.getByText('Dictation is unavailable',{exact:false})).toBeVisible()
  await page.getByRole('textbox',{name:'Question',exact:true}).fill('When does it close?')
  await page.getByRole('button',{name:'Ask a question',exact:true}).click()
  await expect(page.getByRole('link',{name:'Page 1'}).first()).toHaveAttribute('href','#page-1')
  const readerAxe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze()
  expect(readerAxe.violations.map(v=>v.id)).toEqual([])
  await page.getByRole('textbox',{name:'Name',exact:true}).fill('Renamed application')
  await page.getByRole('button',{name:'Rename',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Renamed application',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Delete document'}).click()
  await page.getByRole('button',{name:'Confirm deletion'}).click()
  await expect(page.getByText('Document deleted.')).toBeVisible()
  await expect(page.getByText('No documents yet.',{exact:false})).toBeVisible()
  await page.getByRole('button',{name:'Explain my screen',exact:true}).click()
  await page.getByLabel('Choose a screenshot').setInputFiles({name:'sample.png',mimeType:'image/png',buffer:Buffer.from('mock-screenshot')})
  await page.getByRole('button',{name:'Explain screenshot',exact:true}).click()
  await expect(page.getByText('The screenshot shows a Continue button.')).toBeVisible()
  await page.setViewportSize({width:375,height:812})
  await page.getByRole('button',{name:'Settings',exact:true}).click()
  await page.getByRole('combobox',{name:'Theme',exact:true}).selectOption('contrast')
  await page.getByRole('checkbox',{name:'Reduce motion'}).check()
  await page.getByRole('button',{name:'Save settings'}).click()
  await expect(page.getByText('Settings saved.')).toBeVisible()
  await expect(page.locator('.shell')).toHaveAttribute('data-theme','contrast')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  await page.reload()
  await expect(page.getByText('Welcome, Reader')).toBeVisible()
  await page.getByRole('button',{name:'Sign out',exact:true}).click()
  await expect(page.getByRole('button',{name:'Sign in',exact:true})).toBeVisible()
})

test('auth pages reflow and password recovery sends the configured redirect',async({page})=>{
  await page.goto('/')
  await page.getByRole('button',{name:'Sign in',exact:true}).click()
  for(const width of [1440,1152,960,768,720,375,320]){
    await page.setViewportSize({width,height:900})
    expect(await page.evaluate(()=>document.documentElement.scrollWidth),`auth at ${width}px`).toBeLessThanOrEqual(width)
  }
  await page.getByLabel('Email').focus()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Password')).toBeFocused()
  await page.getByRole('button',{name:'Forgot password',exact:true}).click()
  await page.getByLabel('Email').fill('reader@example.com')
  const recovery = page.waitForRequest(req=>new URL(req.url()).pathname.endsWith('/recover'))
  await page.getByRole('button',{name:'Reset your password',exact:true}).click()
  expect(new URL((await recovery).url()).searchParams.get('redirect_to')).toBe('http://localhost:5173/')
  await expect(page.getByRole('status')).toContainText('recovery link')
})

test('public landing opens signup and reflows',async({page})=>{
  await page.setViewportSize({width:320,height:720})
  await page.goto('/')
  await expect(page.getByRole('heading',{name:'Understand more. Read your way.'})).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.getByRole('button',{name:'Get started'}).click()
  await expect(page.getByRole('heading',{name:'Create an account'})).toBeVisible()
  await page.getByRole('button',{name:'Back to home'}).click()
  await expect(page.getByRole('button',{name:'Get started'})).toBeVisible()
})
