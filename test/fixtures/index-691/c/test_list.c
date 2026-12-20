/* test_list.c - tests of list.c, run by hand. */
#include <stdio.h>
#include "list.h"

static int failures = 0;

#define CHECK(cond) do { \
    if (!(cond)) { \
        fprintf(stderr, "%s:%d: %s\n", __FILE__, __LINE__, #cond); \
        failures++; \
    } \
} while (0)

static void test_new_is_empty(void)
{
    list_t *list = list_new();
    CHECK(list != NULL);
    CHECK(list_length(list) == 0);
    list_free(list);
}

static void test_push_then_pop(void)
{
    list_t *list = list_new();
    int value = 0;
    CHECK(list_push(list, 10) == 0);
    CHECK(list_push(list, 20) == 0);
    CHECK(list_length(list) == 2);
    CHECK(list_pop(list, &value) == 0);
    CHECK(value == 20);
    CHECK(list_length(list) == 1);
    list_free(list);
}

static void test_pop_empty_fails(void)
{
    list_t *list = list_new();
    int value = 0;
    CHECK(list_pop(list, &value) == -1);
    list_free(list);
}

static void test_null_is_safe(void)
{
    int value = 0;
    CHECK(list_push(NULL, 1) == -1);
    CHECK(list_pop(NULL, &value) == -1);
    CHECK(list_length(NULL) == 0);
    list_free(NULL);
}

static void test_many_values(void)
{
    list_t *list = list_new();
    int i;
    int value = 0;
    for (i = 0; i < 1000; i++) {
        CHECK(list_push(list, i) == 0);
    }
    CHECK(list_length(list) == 1000);
    for (i = 999; i >= 0; i--) {
        CHECK(list_pop(list, &value) == 0);
        CHECK(value == i);
    }
    list_free(list);
}

int main(void)
{
    test_new_is_empty();
    test_push_then_pop();
    test_pop_empty_fails();
    test_null_is_safe();
    test_many_values();
    if (failures > 0) {
        fprintf(stderr, "%d check(s) failed\n", failures);
        return 1;
    }
    printf("all checks passed\n");
    return 0;
}
