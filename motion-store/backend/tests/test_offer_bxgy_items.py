from types import SimpleNamespace as S
from django.test import SimpleTestCase
from apps.api.views import _offer_disc_py


def L(name, price, qty=1):
    return {'mode': 'PIECE', 'qty': qty, 'kg': 0, 'price': price, 'code': '', 'name': name, 'kind': None, 'segment': None, 'brand': None, 'grade': None, 'season': None}


class BuyItemGetItemTest(SimpleTestCase):
    """ «اشتري سويت شيرت 1 وخد بنطلون جوكن 1 ببلاش» """
    o = S(offer_type='BXGY', params={'buy': 'سويت شيرت 1', 'get': 'بنطلون جوكن 1', 'getPct': '100'}, targets={}, max_discount=None)

    def test_item_to_item(self):
        self.assertEqual(_offer_disc_py(self.o, [L('سويت شيرت رجالي', 400), L('بنطلون جوكن', 250)], 0), 250)
        self.assertEqual(_offer_disc_py(self.o, [L('سويت شيرت', 400)], 0), 0)
        self.assertEqual(_offer_disc_py(self.o, [L('بنطلون جوكن', 250), L('بلوزة', 100)], 0), 0)
        self.assertEqual(_offer_disc_py(self.o, [L('سويت شيرت', 400, 2), L('بنطلون جوكن', 250), L('بنطلون جوكن اسود', 230)], 0), 480)

    def test_spelling_differences(self):
        self.assertEqual(_offer_disc_py(self.o, [L('سويتشيرت 1', 650), L('بنطلون  جوكن 4', 450)], 0), 450)

    def test_numbers_still_work(self):
        o = S(offer_type='BXGY', params={'buy': '2', 'get': '1', 'getPct': '100'}, targets={}, max_discount=None)
        self.assertEqual(_offer_disc_py(o, [L('a', 100), L('b', 200), L('c', 300)], 0), 100)
