import unittest
from renderer import children, val, render

class BaselineTest(unittest.TestCase):
    def test_properties(self):
        root = {'children': [{'name': 'name', 'index': 0, 'value': 'PFD'}, {'name': 'view', 'index': 0, 'value': 1024}, {'name': 'view', 'index': 1, 'value': 1024}]}
        self.assertEqual(val(root, 'name'), 'PFD')
        self.assertEqual(len(children(root, 'name')), 1)

    def test_empty_canvas(self):
        root = {'children': [{'name': 'name', 'index': 0, 'value': 'PFD'}, {'name': 'view', 'index': 0, 'value': 1024}, {'name': 'view', 'index': 1, 'value': 1024}]}
        self.assertIn('<svg', render(root))

if __name__ == '__main__':
    unittest.main()
