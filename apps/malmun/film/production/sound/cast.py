from tts import *
C = {
 'mother': ('빵 먹고 싶어? 자, 여기 빵.', dict(seolyeon='5jojB5CKi8NRVDTBYUFc', jisun='7Tms2JpTU4QYeCNp0Gtn', suri='6yh8zsNIy3q3oI4ztsmm')),
 'gran': ('아이고, 내 새끼! 어디 가?', dict(mrskim='qNaZx6wRiQJf4VSKTneI', haemi='ZjAPD4f11zlnEnZpKDgo', mjay='SrkN8J8D7m8bAtmS0uiq', sense='4ZyQg1IsuTfM0CGpUQN0')),
 'haru': ('빵 사러 가요! 싫어!', dict(sol='rktThUwWbbFcs6j3LkWs', aria='O2KReOFLpoR65nz6C9Se', chaemong='DGDjWy2CQ8Ishu0meQte', duri='gT64YmObGzsf52kf6Vpk', sehee='jtpXJKfc8wz06n9OW6cG', jiae='3TIJuP53f43TXi08ZJE1', haeun='nMMuB1GJKX8pVED6FALk')),
 'father': ('간장 좀 줘요. 어디 가?', dict(harry='BNr4zvrC1bGIdIstzjFQ', taejun='bWwm3zjITklowyXjlb3C', supwayb='QzNbwe6PI5pPYz1odH4j', ben='2Lqdr3NogQ7cw7DRXpv2')),
 'grandpa': ('어디 가?', dict(bongpal='PLfpgtLkFW07fDYbUiRJ', namchun='5ON5Fnz24cnOozEQfGAm')),
 'lady': ('어디 가?', dict(bora='tKOwOfeYZTLVHTOGQyhR', soyeon='HCCfthU951yGEv1opAki')),
 'jiho': ('어디 가?', dict(taemin='Ir7oQcBXWiq4oFGROCfj', junho='srhGhMYcxqeTNVuSRvWg', deoksu='IAETYMYM3nJvjnlkVTKI')),
}
from concurrent.futures import ThreadPoolExecutor
for who, (text, vs) in C.items():
    for n, v in vs.items():
        try: say(f'cast-{who}-{n}', v, text)
        except RuntimeError as e: print(who, n, str(e)[:120])
print(spent())
