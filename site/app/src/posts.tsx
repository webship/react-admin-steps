import {
    ArrayField,
    ArrayInput,
    AutocompleteInput,
    BooleanInput,
    BulkDeleteButton,
    BulkExportButton,
    BulkUpdateButton,
    ChipField,
    Create,
    DataTable,
    DateField,
    DateInput,
    Edit,
    EditButton,
    List,
    NumberField,
    ReferenceField,
    ReferenceInput,
    ReferenceManyField,
    SearchInput,
    SelectInput,
    Show,
    ShowButton,
    SimpleFormIterator,
    SimpleShowLayout,
    SingleFieldList,
    TabbedForm,
    TextField,
    TextInput,
    maxLength,
    required,
} from 'react-admin';

const statusChoices = [
    { id: 'draft', name: 'Draft' },
    { id: 'published', name: 'Published' },
];

const postFilters = [
    <SearchInput key="q" source="q" alwaysOn />,
    <SelectInput key="status" source="status" choices={statusChoices} />,
    <ReferenceInput key="author_id" source="author_id" reference="authors" label="Author">
        <SelectInput optionText="name" label="Author" />
    </ReferenceInput>,
];

const PostBulkActions = () => (
    <>
        <BulkUpdateButton label="Publish" data={{ status: 'published' }} />
        <BulkExportButton />
        <BulkDeleteButton />
    </>
);

export const PostList = () => (
    <List filters={postFilters} sort={{ field: 'published_at', order: 'DESC' }} perPage={10}>
        <DataTable rowClick="show" bulkActionButtons={<PostBulkActions />}>
            <DataTable.Col source="title" />
            <DataTable.Col source="status" />
            <DataTable.Col source="published_at" label="Published on" field={DateField} />
            <DataTable.Col source="author_id" label="Author">
                <ReferenceField source="author_id" reference="authors" link={false} />
            </DataTable.Col>
            <DataTable.NumberCol source="views" />
            <DataTable.Col label="Actions">
                <EditButton />
                <ShowButton />
            </DataTable.Col>
        </DataTable>
    </List>
);

const PostForm = () => (
    <TabbedForm>
        <TabbedForm.Tab label="Summary">
            <TextInput source="title" validate={[required(), maxLength(80)]} />
            <TextInput source="teaser" multiline />
            <SelectInput source="status" choices={statusChoices} validate={required()} />
            <DateInput source="published_at" label="Published on" />
            <ReferenceInput source="author_id" reference="authors">
                <AutocompleteInput optionText="name" label="Author" validate={required()} />
            </ReferenceInput>
            <BooleanInput source="commentable" label="Open to comments" />
        </TabbedForm.Tab>
        <TabbedForm.Tab label="Body">
            <TextInput source="body" multiline minRows={4} validate={required()} />
        </TabbedForm.Tab>
        <TabbedForm.Tab label="Tags">
            <ArrayInput source="tags">
                <SimpleFormIterator inline>
                    <TextInput source="name" label="Tag" validate={required()} />
                </SimpleFormIterator>
            </ArrayInput>
        </TabbedForm.Tab>
    </TabbedForm>
);

export const PostEdit = () => (
    <Edit>
        <PostForm />
    </Edit>
);

export const PostCreate = () => (
    <Create redirect="edit" record={{ status: 'draft', tags: [], commentable: true }}>
        <PostForm />
    </Create>
);

export const PostShow = () => (
    <Show>
        <SimpleShowLayout>
            <TextField source="title" />
            <TextField source="teaser" />
            <TextField source="status" />
            <DateField source="published_at" label="Published on" />
            <ReferenceField source="author_id" reference="authors" label="Author" />
            <NumberField source="views" />
            <ArrayField source="tags">
                <SingleFieldList linkType={false}>
                    <ChipField source="name" size="small" />
                </SingleFieldList>
            </ArrayField>
            <TextField source="body" />
            <ReferenceManyField label="Comments" reference="comments" target="post_id">
                <DataTable bulkActionButtons={false} rowClick={false}>
                    <DataTable.Col source="author" />
                    <DataTable.Col source="body" />
                </DataTable>
            </ReferenceManyField>
        </SimpleShowLayout>
    </Show>
);
